// tools/seed-demo.mjs: no demo-site name in the file, and --apply is refused unless the local config names the target.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.resolve(here, '..', '..', '..', '..', 'tools', 'seed-demo.mjs');
const run = (args, env) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env: { PATH: process.env.PATH, FORGE_EMAIL: 'a@b.test', FORGE_API_TOKEN: 'x', ...env }, timeout: 20000 });

test('the script file names no site', () => {
  const text = readFileSync(script, 'utf8');
  const hosts = [...text.matchAll(/([A-Za-z0-9<>-]+)\.atlassian\.net/g)].map((m) => m[1]);
  assert.deepEqual(hosts.filter((h) => h !== '<name>'), [], 'only the generic <name> placeholder may appear');
  assert.doesNotMatch(text, /one-atlas|pvenkat/i);
});

test('without a site (no env, no local file) it refuses to run', () => {
  const r = run(['--universities'], { DEMO_SITE_FILE: path.join(tmpdir(), 'no-such-demo-site.json') });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /set DEMO_SITE or tools\/demo-site\.local\.json/);
});

test('--apply is refused when the target is not the site in the local file, before any network call', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'seed-'));
  const file = path.join(dir, 'site.json');
  writeFileSync(file, JSON.stringify({ demoSite: 'https://demo-one.atlassian.net' }));
  for (const flags of [['--universities', '--apply'], ['--reset-review', '--apply']]) {
    const other = run(flags, { DEMO_SITE_FILE: file, DEMO_SITE: 'https://other-two.atlassian.net' });
    assert.equal(other.status, 1, flags.join(' '));
    assert.match(other.stderr, /--apply is allowed only on the demo site/);
    const none = run(flags, { DEMO_SITE_FILE: path.join(dir, 'missing.json'), DEMO_SITE: 'https://demo-one.atlassian.net' });
    assert.equal(none.status, 1);
    assert.match(none.stderr, /--apply is allowed only on the demo site/);
  }
});
