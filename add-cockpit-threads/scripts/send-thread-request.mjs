#!/usr/bin/env node
// Sends one thread request to an app's events route, signed exactly as Pigeon signs it, and prints the answer.
// For trying an app's readThread / applyThreadAction before Pigeon is switched on (add-cockpit-threads, go-live).
//
//   node send-thread-request.mjs --url http://localhost:3000/api/communication/events --ref <ref> --person <email>
//        [--action comment|react|edit|delete|complete] [--text …] [--parent <id>] [--target <id>] [--emoji 👍] [--on true|false]
//        [--file path ...] [--action-id <uuid>] [--secret-env NAME] [--check]
//
// The secret comes from the environment variable COMMUNICATION_EVENTS_SECRET (or --secret-env NAME), else from
// .env.local in the current folder. It is never printed. --check runs the answer's thread through threadCheck from the
// project's own @xtremax/pigeon/thread. Node 20 or later; no dependencies.

import { createHmac, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { createRequire } from 'node:module';

const args = process.argv.slice(2);
const opts = { file: [] };
for (let i = 0; i < args.length; i += 1) {
  const key = args[i];
  if (!key.startsWith('--')) fail(`Unexpected argument: ${key}`);
  const name = key.slice(2);
  if (name === 'check' || name === 'help') {
    opts[name] = true;
    continue;
  }
  const value = args[i + 1];
  if (value === undefined || value.startsWith('--')) fail(`--${name} needs a value`);
  i += 1;
  if (name === 'file') opts.file.push(value);
  else opts[name] = value;
}

function fail(message) {
  console.error(message);
  process.exit(2);
}

if (opts.help || !opts.url || !opts.ref || !opts.person) {
  console.log('Usage: send-thread-request.mjs --url <events route> --ref <ref> --person <email> [--action …] [--check]\nSee the comment at the top of this file.');
  process.exit(opts.help ? 0 : 2);
}

function secretOf() {
  const name = opts['secret-env'] ?? 'COMMUNICATION_EVENTS_SECRET';
  if (process.env[name]) return process.env[name];
  if (existsSync('.env.local')) {
    for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
      const m = new RegExp(`^\\s*${name}\\s*=\\s*(.*)\\s*$`).exec(line);
      if (m) return m[1].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  fail(`No ${name} in the environment or in .env.local`);
}

const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.pdf': 'application/pdf', '.txt': 'text/plain', '.csv': 'text/csv' };

const base = {
  requestId: randomUUID(),
  version: 1,
  ref: opts.ref,
  person: opts.person.trim().toLowerCase(),
  requestedAt: new Date().toISOString(),
  via: 'cockpit',
  test: true,
};

let body;
if (!opts.action) {
  body = { ...base, type: 'thread.read_requested' };
} else {
  const action = { actionId: opts['action-id'] ?? randomUUID(), action: opts.action };
  if (opts.action === 'comment') {
    if (!opts.text) fail('--action comment needs --text');
    Object.assign(action, { text: opts.text, parent: opts.parent ?? null });
    if (opts.file.length) {
      action.files = opts.file.map((path) => ({ name: basename(path), type: opts.type ?? TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream', data: readFileSync(path).toString('base64') }));
    }
  } else if (opts.action === 'react') {
    if (!opts.target || !opts.emoji) fail('--action react needs --target and --emoji');
    Object.assign(action, { target: opts.target, emoji: opts.emoji, on: opts.on !== 'false' });
  } else if (opts.action === 'edit') {
    if (!opts.target || !opts.text) fail('--action edit needs --target and --text');
    Object.assign(action, { target: opts.target, text: opts.text });
  } else if (opts.action === 'delete') {
    if (!opts.target) fail('--action delete needs --target');
    Object.assign(action, { target: opts.target });
  } else if (opts.action === 'complete') {
    // Marks a flagged thread done. It carries nothing but the action, as Pigeon sends it.
    if (opts.target || opts.text || opts.file.length) fail('--action complete takes no --target, --text or --file');
  } else {
    fail(`Unknown --action ${opts.action}`);
  }
  body = { ...base, type: 'thread.action_requested', ...action };
}

const raw = JSON.stringify(body);
const timestamp = String(Math.floor(Date.now() / 1000));
const signature = `v1=${createHmac('sha256', secretOf()).update(`${timestamp}.${raw}`).digest('hex')}`;

const started = Date.now();
const res = await fetch(opts.url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Communication-Event-Id': body.requestId,
    'X-Communication-Timestamp': timestamp,
    'X-Communication-Signature': signature,
  },
  body: raw,
});
const ms = Date.now() - started;
const text = await res.text();
const limit = body.type === 'thread.read_requested' ? 8000 : body.files?.length ? 20000 : 10000;

console.log(`${body.type}${body.action ? ` (${body.action}, actionId ${body.actionId})` : ''}: ${res.status} in ${ms} ms${ms > limit ? `, over Pigeon's ${limit / 1000} s` : ''}`);
if (!text) process.exit(res.ok ? 0 : 1);

let answer;
try {
  answer = JSON.parse(text);
} catch {
  console.log(text.slice(0, 2000));
  process.exit(1);
}
console.log(JSON.stringify(answer, null, 2));
console.log(`${Buffer.byteLength(text)} bytes (a live thread may be up to 262144)`);

if (opts.check && answer.detail) {
  try {
    const require = createRequire(`${process.cwd()}/package.json`);
    const { threadCheck } = await import(require.resolve('@xtremax/pigeon/thread'));
    console.log(threadCheck(answer.detail) ? 'threadCheck: passes' : 'threadCheck: FAILS - Pigeon would read this as not reachable');
  } catch (error) {
    console.log(`threadCheck not run: ${error instanceof Error ? error.message : 'unknown'}`);
  }
}
process.exit(res.ok ? 0 : 1);
