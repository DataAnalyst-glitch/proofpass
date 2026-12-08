#!/usr/bin/env node
// Fetch public official-source pages for a pack and store normalised text snapshots + sha256.
// Dev tooling only (local Node), NOT app egress. Public pages only; no credentials are sent.
// Text = engine parser p1-text-v2 (app/src/engine/text.js), the same parser the app uses at runtime.
// Usage: node tools/fetch-pack-evidence.mjs app/packs/au-500.sources.json [--check]
//   --check: fetch again and compare with the stored manifest (writes nothing).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { extractSearchableText, sha256Hex, TEXT_PARSER_VERSION } from '../app/src/engine/text.js';
import { isBlockedResponse } from '../app/src/domain/sources.js';

const ALLOWED = new Set(['immi.homeaffairs.gov.au', 'web.archive.org']);
const [specPath, flag] = process.argv.slice(2);
if (!specPath) { console.error('usage: fetch-pack-evidence.mjs <sources.json> [--check]'); process.exit(1); }
const CHECK = flag === '--check';
const spec = JSON.parse(await readFile(specPath, 'utf8'));
const outDir = path.join(path.dirname(specPath), 'evidence');
await mkdir(outDir, { recursive: true });
const stored = CHECK ? JSON.parse(await readFile(path.join(outDir, 'manifest.json'), 'utf8')) : [];

const manifest = [];
let diffs = 0;
for (const s of spec.snapshots) {
  const host = new URL(s.fetchUrl).host;
  if (!ALLOWED.has(host)) { console.error(`not allowlisted: ${host}`); process.exit(1); }
  if (s.label === 'ARCHIVED SNAPSHOT' && host !== 'web.archive.org') { console.error(`${s.snapshotId}: archived label needs web.archive.org`); process.exit(1); }
  const res = await fetch(s.fetchUrl, { headers: { Accept: 'text/html', 'User-Agent': 'ProofPass-dev-tooling/0.1 (official source evidence capture)' } });
  const html = await res.text();
  if (!res.ok || isBlockedResponse(res.status, html)) {
    console.error(`STOP: ${s.snapshotId} HTTP ${res.status} or blocked/challenge page`); process.exit(3);
  }
  const text = extractSearchableText(html);
  if (text.length < 500) { console.error(`STOP: ${s.snapshotId} text too short (${text.length})`); process.exit(3); }
  const sha256 = sha256Hex(text);
  if (CHECK) {
    const prev = stored.find((e) => e.snapshotId === s.snapshotId);
    const same = prev?.sha256 === sha256;
    if (!same) diffs += 1;
    console.log(`${s.snapshotId}\tHTTP ${res.status}\t${text.length} chars\t${sha256.slice(0, 12)}\t${same ? 'SAME as stored' : `DIFFERENT (stored ${prev?.sha256?.slice(0, 12)})`}`);
    continue;
  }
  const file = `${s.snapshotId}.txt`;
  await writeFile(path.join(outDir, file), text, 'utf8');
  manifest.push({ snapshotId: s.snapshotId, sourceId: s.sourceId, url: s.url, fetchUrl: s.fetchUrl, label: s.label,
    ...(s.archivedAt ? { archivedAt: s.archivedAt } : {}),
    capturedAt: new Date().toISOString(), httpStatus: res.status, parserVersion: TEXT_PARSER_VERSION, file, chars: text.length, sha256 });
  console.log(`${s.snapshotId}\tHTTP ${res.status}\t${text.length} chars\t${sha256.slice(0, 12)}`);
}
if (CHECK) process.exit(diffs ? 4 : 0);
await writeFile(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
