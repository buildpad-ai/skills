// The baseline (S9, tag v1.0.0): reading files at a ref, R5's name rule and R7's Supabase-view
// parity, against the baseline and against the latest release tag. Runs git.
import { git } from './checked-set.mjs';
import { lines, decodeUtf8 } from './markdown.mjs';
import { viewLines, fileBackend } from './passages.mjs';
import { POINTER_LINE } from './gate.mjs';
import { frontMatterFields, removeDescriptionValue, isNameBearing } from './frontmatter.mjs';

export class BaselineError extends Error {}

export function baselineMessage(ref) {
  return `baseline ref ${ref} not found: fetch tags (fetch-depth: 0) or create the tag (S9)`;
}

/** Throws BaselineError when `ref` names no commit in `repo`. */
export function assertRef(ref, repo = process.cwd()) {
  const out = git(repo, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], { allowFail: true });
  if (out === null) throw new BaselineError(baselineMessage(ref));
}

/** Each path's bytes at `ref` (null where the path holds no file), in one `git cat-file --batch`. */
export function readAtRef(ref, paths, { repo = process.cwd() } = {}) {
  const result = new Map();
  if (paths.length === 0) return result;
  const input = paths.map((p) => `${ref}:${p}\n`).join('');
  const out = git(repo, ['cat-file', '--batch'], { input });
  let pos = 0;
  for (const p of paths) {
    const nl = out.indexOf(0x0a, pos);
    const header = out.subarray(pos, nl).toString('utf8');
    pos = nl + 1;
    const parts = header.split(' ');
    if (parts.length < 3 || parts.at(-1) === 'missing' || header.endsWith(' missing') || header.endsWith(' ambiguous')) {
      result.set(p, null);
      continue;
    }
    const size = Number(parts[2]);
    const content = out.subarray(pos, pos + size);
    pos += size + 1;
    result.set(p, parts[1] === 'blob' ? Buffer.from(content) : null);
  }
  return result;
}

/** One file's bytes at `ref`, or null when it did not exist there. */
export function showAtRef(ref, p, { repo = process.cwd() } = {}) {
  return readAtRef(ref, [p], { repo }).get(p);
}

const GATE_BEGIN = '<!-- backend-gate:begin';
const GATE_END = '<!-- backend-gate:end';
const bare = (seg) => (seg.endsWith('\r') ? seg.slice(0, -1) : seg);

function removeGates(kept) {
  const out = [];
  for (let i = 0; i < kept.length; i++) {
    if (!bare(kept[i].seg).trim().startsWith(GATE_BEGIN)) {
      out.push(kept[i]);
      continue;
    }
    let j = i;
    while (j < kept.length && !bare(kept[j].seg).trim().startsWith(GATE_END)) j++;
    if (j + 1 < kept.length && bare(kept[j + 1].seg).trim() === '') j++;
    i = j;
  }
  return out;
}

/**
 * R7 parity of one file: its Supabase view, with the Gate block plus one following blank line, the
 * Pointer line and the front-matter `description` value removed, against the baseline file with
 * its `description` value removed. `firstDiffLine` is a line of the raw file.
 */
export function supabaseViewParity(p, text, baseline) {
  const baseText = typeof baseline === 'string' ? baseline : baseline.toString('utf8');
  let kept = viewLines(text, 'supabase').kept;
  kept = removeGates(kept).filter((k) => bare(k.seg) !== POINTER_LINE);
  kept = removeDescriptionValue(kept);
  const base = removeDescriptionValue(baseText.split('\n').map((seg, i) => ({ line: i + 1, seg })));
  const n = Math.max(kept.length, base.length);
  for (let i = 0; i < n; i++) {
    if (kept[i]?.seg !== base[i]?.seg) {
      const line = kept[i]?.line ?? (kept.at(-1)?.line ?? 0) + 1;
      return { equal: false, firstDiffLine: line };
    }
  }
  return { equal: true, firstDiffLine: null };
}

function firstDiffLineBytes(cur, base) {
  if (!cur || !base) return 1;
  const a = cur.toString('latin1').split('\n');
  const b = base.toString('latin1').split('\n');
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return i + 1;
  return 1;
}

/**
 * R7 over the checked set. `current` and `baseline`: Map path → Buffer. `uc`: folders whose row is
 * UC (byte-identical, always). `converted`: folders with `converted/<folder>`. `listed`: paths
 * that have an entry in `supabase-view-changes/*.json`.
 */
export function supabaseViewFindings({ current, baseline, uc, converted, listed }) {
  const findings = [];
  const push = (p, line, code, message) => findings.push({ rule: 'R7', path: p, line, code, message });
  const paths = [...new Set([...current.keys(), ...baseline.keys()])].sort();
  for (const p of paths) {
    const top = p.split('/')[0];
    const cur = current.get(p) ?? null;
    const base = baseline.get(p) ?? null;
    if (uc.has(top)) {
      if (!cur || !base || !cur.equals(base)) {
        const what = !cur ? 'removed' : !base ? 'added' : 'changed';
        push(p, firstDiffLineBytes(cur, base), 'unchanged-folder-differs', `file ${what} in a folder that must stay byte-identical to the baseline (UC)`);
      }
      continue;
    }
    if (!converted.has(top) || listed.has(p)) continue;
    const curText = cur ? decodeUtf8(cur) : null;
    const inSupabaseView = cur !== null && (curText === null || fileBackend(p, curText) !== 'engine');
    if (!base) {
      if (inSupabaseView) push(p, 1, 'new-file-unlisted', 'a new file in the Supabase view has no entry in supabase-view-changes/');
      continue;
    }
    if (!inSupabaseView) {
      push(p, 1, 'file-removed-unlisted', 'a baseline file is missing from the Supabase view and has no entry in supabase-view-changes/');
      continue;
    }
    const baseText = decodeUtf8(base);
    if (curText === null || baseText === null) {
      if (!cur.equals(base)) push(p, firstDiffLineBytes(cur, base), 'supabase-view-differs', 'bytes differ from the baseline and the file has no entry in supabase-view-changes/');
      continue;
    }
    const r = supabaseViewParity(p, curText, baseText);
    if (!r.equal) push(p, r.firstDiffLine, 'supabase-view-differs', 'the Supabase view differs from the baseline and the file has no entry in supabase-view-changes/');
  }
  return findings;
}

/**
 * The latest `v*` tag reachable from HEAD in `repo`, other than `exclude` (the tag being pushed);
 * null when there is none, as in a shallow clone without tags.
 */
export function latestReleaseTag(repo, { exclude = null } = {}) {
  const args = ['describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*'];
  if (exclude) args.push('--exclude', exclude);
  args.push('HEAD');
  const out = git(repo, args, { allowFail: true });
  const tag = out === null ? '' : out.toString('utf8').trim();
  return tag === '' ? null : tag;
}

const semver = (t) => {
  const m = /^v(\d+)\.(\d+)\.(\d+)$/.exec(t ?? '');
  return m ? m.slice(1).map(Number) : null;
};

/** Whether `release` (an entry's tag) comes after `tag`: a release not yet cut. */
export function isAfterTag(release, tag) {
  const a = semver(release);
  const b = semver(tag);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

// A text file's Supabase view as R7 compares it between releases: the Gate block plus one blank
// line and the Pointer line removed, then split into the front-matter `description` (its raw
// lines) and the rest (with the description value removed).
function releaseView(text) {
  const kept = removeGates(viewLines(text, 'supabase').kept).filter((k) => bare(k.seg) !== POINTER_LINE);
  const d = frontMatterFields(kept.map((k) => bare(k.seg)))?.get('description');
  return {
    description: d ? { raw: kept.slice(d.start, d.end + 1).map((k) => k.seg).join('\n'), line: kept[d.start].line } : null,
    rest: removeDescriptionValue(kept),
  };
}

/**
 * R7 between releases. `current` and `previous`: Map path → Buffer, the work tree and the latest
 * release `tag`. `converted`: folders with `converted/<folder>`. `entries`: every change-file
 * entry. In a converted folder, a file whose Supabase view differs from the one at `tag` needs an
 * entry whose `release` is "unreleased" or a tag after `tag`: a new file one of kind `new-file`, a
 * changed `description` one of kind `description`, other changed text one of kind `text` or
 * `removed-link`, a removed file one of any kind.
 */
export function releaseViewFindings({ current, previous, tag, converted, entries }) {
  const findings = [];
  const pending = entries.filter((e) => e.release === 'unreleased' || isAfterTag(e.release, tag));
  const covered = (p, kinds) => pending.some((e) => e.path === p && (!kinds || kinds.includes(e.kind)));
  const push = (p, line, code, kinds, what) => {
    if (covered(p, kinds)) return;
    const need = kinds ? kinds.map((k) => `"${k}"`).join(' or ') : 'an';
    findings.push({ rule: 'R7', path: p, line, code, message: `${what} since ${tag}, and the file has no ${need} entry released "unreleased" or after ${tag} in supabase-view-changes/` });
  };
  const inView = (p, buf, text) => buf !== null && (text === null || fileBackend(p, text) !== 'engine');
  const paths = [...new Set([...current.keys(), ...previous.keys()])].sort();
  for (const p of paths) {
    if (!converted.has(p.split('/')[0])) continue;
    const cur = current.get(p) ?? null;
    const prev = previous.get(p) ?? null;
    const curText = cur ? decodeUtf8(cur) : null;
    const prevText = prev ? decodeUtf8(prev) : null;
    const curIn = inView(p, cur, curText);
    const prevIn = inView(p, prev, prevText);
    if (!curIn && !prevIn) continue;
    if (!prevIn) {
      push(p, 1, 'new-file-since-release', ['new-file'], 'a file is new in the Supabase view');
      continue;
    }
    if (!curIn) {
      push(p, 1, 'file-removed-since-release', null, 'a file left the Supabase view');
      continue;
    }
    if (curText === null || prevText === null) {
      if (!cur.equals(prev)) push(p, firstDiffLineBytes(cur, prev), 'view-changed-since-release', ['text', 'removed-link'], 'the bytes changed');
      continue;
    }
    const a = releaseView(curText);
    const b = releaseView(prevText);
    if (a.description?.raw !== b.description?.raw) {
      push(p, a.description?.line ?? 1, 'description-changed-since-release', ['description'], 'the front-matter description changed');
    }
    const n = Math.max(a.rest.length, b.rest.length);
    for (let i = 0; i < n; i++) {
      if (a.rest[i]?.seg !== b.rest[i]?.seg) {
        const line = a.rest[i]?.line ?? (a.rest.at(-1)?.line ?? 0) + 1;
        push(p, line, 'view-changed-since-release', ['text', 'removed-link'], 'the Supabase view changed');
        break;
      }
    }
  }
  return findings;
}

/** R5's baseline rule: a `name` that differs from `git show <baseline>:<path>`. */
export function nameFindings({ current, baseline }) {
  const findings = [];
  for (const [p, cur] of current) {
    if (!isNameBearing(p)) continue;
    const base = baseline.get(p);
    if (!base) continue;
    const curText = decodeUtf8(cur);
    const baseText = decodeUtf8(base);
    if (curText === null || baseText === null) continue;
    const curName = frontMatterFields(lines(curText))?.get('name');
    const baseName = frontMatterFields(lines(baseText))?.get('name');
    if (baseName && curName && curName.value !== baseName.value) {
      findings.push({
        rule: 'R5', path: p, line: curName.start + 1, code: 'name-changed',
        message: `front-matter name "${curName.value}" differs from the baseline "${baseName.value}"`,
      });
    }
  }
  return findings;
}
