import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { makeRepo, change, git, tempDir, L } from './helpers.mjs';
import { checkedSet, checkedSetAtRef, topFolders } from '../lib/checked-set.mjs';
import {
  BaselineError,
  assertRef,
  showAtRef,
  readAtRef,
  supabaseViewParity,
  supabaseViewFindings,
  nameFindings,
} from '../lib/baseline.mjs';
import { GATE_TEXT, POINTER_LINE } from '../lib/gate.mjs';

const FM = (name, description = `The ${name} skill.`) => ['---', `name: ${name}`, `description: ${description}`, '---'];
const SUP = '<!-- buildpad-backend: supabase -->';
const ENG = '<!-- buildpad-backend: engine -->';
const END = '<!-- /buildpad-backend -->';

const BASE = {
  'uc-skill/SKILL.md': L(...FM('uc-skill'), '', '# UC', '', 'Text.'),
  'uc-skill/references/u.md': L('# U'),
  'bp-skill/SKILL.md': L(...FM('bp-skill', 'Build a thing with database migration.'), '', '# BP', '', 'Intro.', '', '## Step 1', '', 'Supabase step text.', '', '## Step 2', '', 'Shared.'),
  'bp-skill/references/r.md': L('# Ref', '', 'Supabase ref.'),
  'bp-skill/assets/a.ts': L('export const a = 1;'),
  'rw-skill/SKILL.md': L(...FM('rw-skill'), '', '# RW', '', 'Old wording.'),
  'agents/a.md': L(...FM('a'), '', '# A'),
  'references/x.md': L('# X'),
  'README.md': L('# Readme'),
  'CHANGELOG.md': L('# Changelog'),
  'tools/repo-check/check.mjs': L('// tool'),
  '.github/workflows/w.yml': L('on: push'),
  '.kiro/specs/s/requirements.md': L('# Spec'),
  'notes/plain.md': L('# Not a skill folder'),
};
const CHECKED = [
  'agents/a.md', 'bp-skill/SKILL.md', 'bp-skill/assets/a.ts', 'bp-skill/references/r.md',
  'references/x.md', 'rw-skill/SKILL.md', 'uc-skill/SKILL.md', 'uc-skill/references/u.md',
];

const currentMap = (root, paths) => new Map(paths.map((p) => [p, readFileSync(path.join(root, p))]));
const r7 = (root, { uc = ['uc-skill'], converted = [], listed = [] } = {}) => {
  const cur = checkedSet(root);
  const base = readAtRef('v1.0.0', checkedSetAtRef('v1.0.0', { repo: root }), { repo: root });
  return supabaseViewFindings({
    current: currentMap(root, cur),
    baseline: base,
    uc: new Set(uc),
    converted: new Set(converted),
    listed: new Set(listed),
  });
};
const show = (fs) => fs.map((f) => `${f.rule} ${f.path}:${f.line} ${f.code}`);

test('checked set from git ls-files: Skill folders, agents/ and references/ only', () => {
  const root = makeRepo(BASE);
  assert.deepEqual(checkedSet(root), CHECKED);
  assert.deepEqual(topFolders(checkedSet(root)), ['agents', 'bp-skill', 'references', 'rw-skill', 'uc-skill']);
  change(root, { 'bp-skill/references/new.md': L('# New') });
  assert.ok(checkedSet(root).includes('bp-skill/references/new.md'));
});

test('checked set of a git archive copy: from git ls-tree of the ref, or else a directory walk', () => {
  const root = makeRepo(BASE);
  const out = tempDir();
  const tar = path.join(tempDir(), 'baseline.tar');
  git(root, 'archive', '--format=tar', '-o', tar, 'v1.0.0');
  execFileSync('tar', ['-xf', tar, '-C', out]);
  assert.deepEqual(checkedSet(out, { ref: 'v1.0.0', repo: root }), CHECKED);
  assert.deepEqual(checkedSet(out), CHECKED);
});

test('a missing baseline ref is a BaselineError with the Error Handling message', () => {
  const root = makeRepo(BASE, { tag: null });
  assert.throws(() => assertRef('v1.0.0', root), (e) => e instanceof BaselineError
    && e.message === 'baseline ref v1.0.0 not found: fetch tags (fetch-depth: 0) or create the tag (S9)');
  const tagged = makeRepo(BASE);
  assert.doesNotThrow(() => assertRef('v1.0.0', tagged));
});

test('showAtRef reads a file at the baseline, or null when it did not exist', () => {
  const root = makeRepo(BASE);
  change(root, { 'uc-skill/SKILL.md': 'changed\n' });
  assert.equal(showAtRef('v1.0.0', 'uc-skill/SKILL.md', { repo: root }).toString('utf8'), BASE['uc-skill/SKILL.md']);
  assert.equal(showAtRef('v1.0.0', 'uc-skill/none.md', { repo: root }), null);
  const many = readAtRef('v1.0.0', ['agents/a.md', 'nope.md'], { repo: root });
  assert.equal(many.get('agents/a.md').toString('utf8'), BASE['agents/a.md']);
  assert.equal(many.get('nope.md'), null);
});

test('R5: a name that differs from the baseline fails; a reworded description does not', () => {
  const root = makeRepo(BASE);
  change(root, {
    'bp-skill/SKILL.md': BASE['bp-skill/SKILL.md'].replace('name: bp-skill', 'name: bp-skill-2'),
    'rw-skill/SKILL.md': BASE['rw-skill/SKILL.md'].replace('The rw-skill skill.', 'Reworded for both kinds.'),
  });
  const cur = checkedSet(root);
  const f = nameFindings({ current: currentMap(root, cur), baseline: readAtRef('v1.0.0', cur, { repo: root }) });
  assert.deepEqual(show(f), ['R5 bp-skill/SKILL.md:2 name-changed']);
});

test('R7: an unchanged tree passes', () => {
  const root = makeRepo(BASE);
  assert.deepEqual(r7(root, { converted: ['bp-skill', 'rw-skill'] }), []);
});

test('R7: a UC folder with one changed byte fails, always', () => {
  const root = makeRepo(BASE);
  change(root, { 'uc-skill/SKILL.md': BASE['uc-skill/SKILL.md'].replace('Text.', 'Text!') });
  assert.deepEqual(show(r7(root)), ['R7 uc-skill/SKILL.md:8 unchanged-folder-differs']);
});

test('R7: a UC folder with a file added or removed fails', () => {
  const root = makeRepo(BASE);
  change(root, { 'uc-skill/references/new.md': L('# New'), 'uc-skill/references/u.md': null });
  assert.deepEqual(show(r7(root)).sort(), [
    'R7 uc-skill/references/new.md:1 unchanged-folder-differs',
    'R7 uc-skill/references/u.md:1 unchanged-folder-differs',
  ]);
});

const MOVED = L(
  ...FM('bp-skill', 'Build a thing with its schema.'),
  '',
  '# BP',
  '',
  GATE_TEXT,
  '',
  'Intro.',
  '',
  '## Step 1',
  '',
  SUP,
  'Supabase step text.',
  END,
  ENG,
  'Engine step text.',
  END,
  '',
  '## Step 2',
  '',
  'Shared.',
);

test('R7: a moved-not-rewritten passage passes (Gate and one blank line, description removed)', () => {
  const root = makeRepo(BASE);
  change(root, {
    'bp-skill/SKILL.md': MOVED,
    'bp-skill/references/r.md': L('<!-- buildpad-backend-file: supabase -->', GATE_TEXT, '', '# Ref', '', 'Supabase ref.'),
    'bp-skill/assets/a.ts': L('// buildpad-backend-file: supabase', POINTER_LINE, 'export const a = 1;'),
    'bp-skill/references/engine.md': L('<!-- buildpad-backend-file: engine -->', GATE_TEXT, '', '# Engine ref'),
  });
  assert.deepEqual(r7(root, { converted: ['bp-skill'] }), []);
});

test('R7: supabaseViewParity removes the Gate plus exactly one following blank line', () => {
  const base = L('# BP', '', 'Intro.');
  assert.deepEqual(supabaseViewParity('x/SKILL.md', L('# BP', '', GATE_TEXT, '', 'Intro.'), base), { equal: true, firstDiffLine: null });
  const twoBlanks = supabaseViewParity('x/SKILL.md', L('# BP', '', GATE_TEXT, '', '', 'Intro.'), base);
  assert.equal(twoBlanks.equal, false);
  assert.equal(twoBlanks.firstDiffLine, 34);
});

test('R7: rewritten supabase text fails at its raw line, unless the file has an entry', () => {
  const root = makeRepo(BASE);
  change(root, { 'bp-skill/SKILL.md': MOVED.replace('Supabase step text.', 'Supabase step text, rewritten.') });
  assert.deepEqual(show(r7(root, { converted: ['bp-skill'] })), ['R7 bp-skill/SKILL.md:44 supabase-view-differs']);
  assert.deepEqual(r7(root, { converted: ['bp-skill'], listed: ['bp-skill/SKILL.md'] }), []);
});

test('R7: a reworded file fails without its entry and passes with it', () => {
  const root = makeRepo(BASE);
  change(root, { 'rw-skill/SKILL.md': BASE['rw-skill/SKILL.md'].replace('Old wording.', 'On an Engine project, new wording.') });
  assert.deepEqual(show(r7(root, { converted: ['rw-skill'] })), ['R7 rw-skill/SKILL.md:8 supabase-view-differs']);
  assert.deepEqual(r7(root, { converted: ['rw-skill'], listed: ['rw-skill/SKILL.md'] }), []);
});

test('R7: a new file in the Supabase view needs an entry; a new Engine-only file does not', () => {
  const root = makeRepo(BASE);
  change(root, {
    'bp-skill/references/shared-new.md': L('# Shared new'),
    'bp-skill/references/engine-new.md': L('<!-- buildpad-backend-file: engine -->', GATE_TEXT, '', '# Engine'),
  });
  assert.deepEqual(show(r7(root, { converted: ['bp-skill'] })), ['R7 bp-skill/references/shared-new.md:1 new-file-unlisted']);
  assert.deepEqual(r7(root, { converted: ['bp-skill'], listed: ['bp-skill/references/shared-new.md'] }), []);
});

test('R7: a baseline file removed from the Supabase view needs an entry', () => {
  const root = makeRepo(BASE);
  change(root, { 'bp-skill/references/r.md': null });
  assert.deepEqual(show(r7(root, { converted: ['bp-skill'] })), ['R7 bp-skill/references/r.md:1 file-removed-unlisted']);
});

test('R7: an unconverted folder that is not UC fails nothing', () => {
  const root = makeRepo(BASE);
  change(root, {
    'rw-skill/SKILL.md': L('# Rewritten completely'),
    'bp-skill/references/r.md': null,
    'bp-skill/references/new.md': L('# New'),
  });
  assert.deepEqual(r7(root), []);
});

// R7 between releases: the Supabase view against the latest release tag.
import { latestReleaseTag, isAfterTag, releaseViewFindings } from '../lib/baseline.mjs';

const cut = (root, tag, files) => {
  change(root, files);
  git(root, 'commit', '-q', '-m', `release ${tag}`);
  git(root, 'tag', '-a', tag, '-m', tag);
};
const rel = (p, kind, release) => ({ path: p, kind, reason: 'One sentence.', release });
// rw-skill and bp-skill as v2.0.0 released them: a reworded description (listed in v2.0.0) and a
// moved-not-rewritten Supabase passage with its Engine passage.
const V2 = {
  'rw-skill/SKILL.md': BASE['rw-skill/SKILL.md'].replace('The rw-skill skill.', 'The rw-skill skill, for both kinds of project.'),
  'bp-skill/SKILL.md': MOVED,
};
const V2_ENTRIES = [rel('rw-skill/SKILL.md', 'description', 'v2.0.0')];
const releasedRepo = () => {
  const root = makeRepo(BASE);
  cut(root, 'v2.0.0', V2);
  return root;
};
const sinceRelease = (root, entries, { tag = 'v2.0.0', converted = ['rw-skill', 'bp-skill'] } = {}) => releaseViewFindings({
  current: currentMap(root, checkedSet(root)),
  previous: readAtRef(tag, checkedSetAtRef(tag, { repo: root }), { repo: root }),
  tag,
  converted: new Set(converted),
  entries,
});

test('R7 since the last release: the latest v* tag, other than the one being pushed; none without tags', () => {
  const root = releasedRepo();
  assert.equal(latestReleaseTag(root), 'v2.0.0');
  assert.equal(latestReleaseTag(root, { exclude: 'v2.0.0' }), 'v1.0.0');
  const bare = makeRepo({ 'x/SKILL.md': L('# X') }, { tag: null });
  assert.equal(latestReleaseTag(bare), null);
  assert.equal(isAfterTag('v3.0.0', 'v2.0.0'), true);
  assert.equal(isAfterTag('v2.10.0', 'v2.9.1'), true);
  assert.equal(isAfterTag('v2.0.0', 'v2.0.0'), false);
  assert.equal(isAfterTag('v1.5.0', 'v2.0.0'), false);
  assert.equal(isAfterTag('unreleased', 'v2.0.0'), false);
});

test('R7 since the last release: a changed description fails without an entry, though an earlier release lists the file', () => {
  const root = releasedRepo();
  change(root, { 'rw-skill/SKILL.md': V2['rw-skill/SKILL.md'].replace('for both kinds of project.', 'for Supabase projects only.') });
  assert.deepEqual(show(sinceRelease(root, V2_ENTRIES)), ['R7 rw-skill/SKILL.md:3 description-changed-since-release']);
  assert.match(sinceRelease(root, V2_ENTRIES)[0].message, /since v2\.0\.0.*"description" entry/);
  // An entry of another kind does not cover it.
  assert.equal(sinceRelease(root, [...V2_ENTRIES, rel('rw-skill/SKILL.md', 'text', 'unreleased')]).length, 1);
  // An "unreleased" entry, or one for the upcoming tag (the release pull request), does.
  assert.deepEqual(sinceRelease(root, [...V2_ENTRIES, rel('rw-skill/SKILL.md', 'description', 'unreleased')]), []);
  assert.deepEqual(sinceRelease(root, [...V2_ENTRIES, rel('rw-skill/SKILL.md', 'description', 'v3.0.0')]), []);
});

test('R7 since the last release: changed Supabase text passes with its entry and fails at its raw line without', () => {
  const root = releasedRepo();
  change(root, { 'bp-skill/SKILL.md': MOVED.replace('Supabase step text.', 'Supabase step text, rewritten.') });
  assert.deepEqual(sinceRelease(root, [...V2_ENTRIES, rel('bp-skill/SKILL.md', 'text', 'unreleased')]), []);
  assert.deepEqual(show(sinceRelease(root, V2_ENTRIES)), ['R7 bp-skill/SKILL.md:44 view-changed-since-release']);
});

test('R7 since the last release: a file whose Supabase view did not change passes', () => {
  const root = releasedRepo();
  change(root, {
    'bp-skill/SKILL.md': MOVED.replace('Engine step text.', 'Engine step text, rewritten.'),
    'bp-skill/references/engine.md': L('<!-- buildpad-backend-file: engine -->', GATE_TEXT, '', '# Engine ref'),
  });
  assert.deepEqual(sinceRelease(root, V2_ENTRIES), []);
});

test('R7 since the last release: a new file needs a new-file entry; a removed file needs an entry', () => {
  const root = releasedRepo();
  change(root, { 'bp-skill/references/new.md': L('# New'), 'bp-skill/references/r.md': null });
  assert.deepEqual(show(sinceRelease(root, V2_ENTRIES)), [
    'R7 bp-skill/references/new.md:1 new-file-since-release',
    'R7 bp-skill/references/r.md:1 file-removed-since-release',
  ]);
  assert.equal(sinceRelease(root, [rel('bp-skill/references/new.md', 'text', 'unreleased')]).length, 2);
  assert.deepEqual(sinceRelease(root, [
    rel('bp-skill/references/new.md', 'new-file', 'unreleased'),
    rel('bp-skill/references/r.md', 'removed-link', 'unreleased'),
  ]), []);
  // An unconverted folder is not compared.
  assert.deepEqual(sinceRelease(root, [], { converted: ['rw-skill'] }), []);
});

// R10 (release rule, lib/release.mjs).
import { releaseIssues, changelogSections, parseChangeFile } from '../lib/release.mjs';

const CHANGELOG = L(
  '# Changelog',
  '',
  '## v2.0.0',
  '',
  '### Supabase projects',
  '',
  '- `rw-skill/SKILL.md`: reworded to be true for both kinds.',
  '',
  '## v1.0.0',
  '',
  'Baseline_Revision.',
);
const entry = (p, release, kind = 'text') => ({ path: p, kind, reason: 'Reworded to be true for both kinds.', release });
const cf = (folder, entries) => ({ file: `tools/repo-check/supabase-view-changes/${folder}.json`, entries });

test('R10: CHANGELOG sections by tag', () => {
  const s = changelogSections(CHANGELOG);
  assert.deepEqual([...s.keys()], ['v2.0.0', 'v1.0.0']);
  assert.equal(s.get('v2.0.0').line, 3);
  assert.match(s.get('v2.0.0').body, /rw-skill\/SKILL\.md/);
  assert.equal(changelogSections(null).size, 0);
});

test('R10: a released entry named in its tag section passes; one missing from it fails', () => {
  assert.deepEqual(releaseIssues([cf('rw-skill', [entry('rw-skill/SKILL.md', 'v2.0.0')])], CHANGELOG, null), []);
  const f = releaseIssues([cf('bp-skill', [entry('bp-skill/SKILL.md', 'v2.0.0', 'description')])], CHANGELOG, null);
  assert.deepEqual(show(f), ['R10 tools/repo-check/supabase-view-changes/bp-skill.json:1 entry-not-in-changelog']);
  const noSection = releaseIssues([cf('rw-skill', [entry('rw-skill/SKILL.md', 'v2.1.0')])], CHANGELOG, null);
  assert.deepEqual(show(noSection), ['R10 tools/repo-check/supabase-view-changes/rw-skill.json:1 entry-not-in-changelog']);
});

test('R10: a missing CHANGELOG.md counts as having no sections', () => {
  assert.deepEqual(releaseIssues([cf('rw-skill', [entry('rw-skill/SKILL.md', 'unreleased')])], null, null), []);
  assert.equal(releaseIssues([cf('rw-skill', [entry('rw-skill/SKILL.md', 'v2.0.0')])], null, null).length, 1);
});

test('R10: an unreleased entry between releases passes', () => {
  assert.deepEqual(releaseIssues([cf('rw-skill', [entry('rw-skill/SKILL.md', 'unreleased')])], CHANGELOG, null), []);
});

test('R10: the same entry on a tag push fails', () => {
  const f = releaseIssues([cf('rw-skill', [entry('rw-skill/SKILL.md', 'unreleased')])], CHANGELOG, 'v2.0.0');
  assert.deepEqual(show(f), ['R10 tools/repo-check/supabase-view-changes/rw-skill.json:1 entry-unreleased-on-tag']);
});

test('R10: a tag push with no CHANGELOG section for the tag fails', () => {
  assert.deepEqual(show(releaseIssues([], CHANGELOG, 'v2.1.0')), ['R10 CHANGELOG.md:1 changelog-missing-tag-section']);
  assert.deepEqual(releaseIssues([], CHANGELOG, 'v2.0.0'), []);
});

test('R10: change files are read and checked for shape and folder', () => {
  const ok = parseChangeFile('tools/repo-check/supabase-view-changes/rw-skill.json', JSON.stringify([entry('rw-skill/SKILL.md', 'unreleased')]));
  assert.deepEqual(ok.issues, []);
  assert.equal(ok.entries.length, 1);
  assert.deepEqual(parseChangeFile('tools/repo-check/supabase-view-changes/rw-skill.json', '[]').entries, []);
  const bad = parseChangeFile('tools/repo-check/supabase-view-changes/rw-skill.json', JSON.stringify([
    entry('other-skill/SKILL.md', 'unreleased'),
    { path: 'rw-skill/SKILL.md', kind: 'rewrite', reason: '', release: 'next' },
  ]));
  assert.deepEqual(bad.issues.map((i) => i.code), ['change-entry-wrong-folder', 'change-entry-invalid']);
  assert.deepEqual(parseChangeFile('tools/repo-check/supabase-view-changes/x.json', '{').issues.map((i) => i.code), ['change-file-invalid']);
});
