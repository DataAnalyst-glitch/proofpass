import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { mapImpact, aggregateCase, runImpact, MESSAGES } from '../impact.js';
import { evaluatePackEvidence } from '../evidence.js';
import { detectChanges } from '../changes.js';
import { extractSearchableText, normaliseText, containsQuote, decodeEntities, decodeJsEscapes, sha256Hex, TEXT_PARSER_VERSION } from '../text.js';
import { UNKNOWN } from '../conditions.js';
import { makePack, liveCheck, fullCase } from './fixture.js';

const pack = makePack();
const { changes } = detectChanges({ pack, evidenceByRule: evaluatePackEvidence(pack, { 'XX-S1': liveCheck() }), detectedAt: '2030-02-03T00:00:00Z' });
const [chLocation, chMembers] = changes;
const rule = (id) => pack.rules.find((r) => r.ruleId === id);
const impact = (ch, facts, key = 'ADV-3') => mapImpact({ changeEvent: ch, rule: rule(ch.ruleId), caseRecord: { requestKey: key, facts }, pack });

test('matched true: lists matched conditions, no missing facts, review wording', () => {
  const r = impact(chLocation, fullCase({ location: 'inside' }));
  assert.equal(r.matched, true);
  assert.deepEqual(r.matchedConditions, [{ fact: 'location', op: 'eq', value: 'inside', actual: 'inside' }]);
  assert.deepEqual(r.missingFacts, []);
  assert.equal(r.message, MESSAGES.true);
  assert.equal(r.requestKey, 'ADV-3');
  assert.equal(r.changeId, chLocation.changeId);
  assert.equal(r.needsCounsellorConfirmation, false);
});

test('matched false: no matched conditions', () => {
  const r = impact(chLocation, fullCase({ location: 'outside' }));
  assert.equal(r.matched, false);
  assert.deepEqual(r.matchedConditions, []);
  assert.equal(r.message, MESSAGES.false);
});

test('matched unknown when a required fact is unknown (never guessed)', () => {
  const r = impact(chLocation, fullCase({ location: 'unknown' }));
  assert.equal(r.matched, UNKNOWN);
  assert.deepEqual(r.missingFacts, ['location']);
  assert.equal(r.message, MESSAGES.unknown);
});

test('all-group truth table over a known and an unknown fact', () => {
  // withMembers eq true AND holds in [same, other]
  const rows = [
    [true, 'same', true, []],
    [true, 'none', false, []],
    [false, 'same', false, []],
    [null, 'same', UNKNOWN, ['withMembers']],
    [null, 'none', false, []],
    [true, 'unknown', UNKNOWN, ['holds']],
    [null, 'unknown', UNKNOWN, ['withMembers', 'holds']],
  ];
  for (const [withMembers, holds, expected, missing] of rows) {
    const r = impact(chMembers, fullCase({ withMembers, holds }));
    assert.equal(r.matched, expected, `${withMembers}/${holds}`);
    assert.deepEqual(r.missingFacts, missing, `${withMembers}/${holds}`);
    assert.equal(r.needsCounsellorConfirmation, true);
  }
});

test('missing case property -> unknown with every rule fact missing', () => {
  const r = impact(chMembers, null);
  assert.equal(r.matched, UNKNOWN);
  assert.equal(r.caseFactsStatus, 'missing');
  assert.deepEqual(r.missingFacts.sort(), ['holds', 'withMembers']);
});

test('invalid case property -> unknown, invalid status, errors listed, nothing matched', () => {
  const r = impact(chLocation, fullCase({ email: 'x@y.z' }));
  assert.equal(r.matched, UNKNOWN);
  assert.equal(r.caseFactsStatus, 'invalid');
  assert.ok(r.errorCount > 0 && !('errors' in r));
  assert.equal(r.message, MESSAGES.invalid);
});

test('mapImpact rejects bad keys and mismatched rules', () => {
  assert.throws(() => impact(chLocation, fullCase(), 'adv-1'));
  assert.throws(() => impact(chLocation, fullCase(), 'ADV-1; DROP'));
  assert.throws(() => mapImpact({ changeEvent: chLocation, rule: rule('XX-R2-MEMBERS'), caseRecord: { requestKey: 'ADV-1', facts: fullCase() }, pack }));
});

test('aggregateCase: true > unknown > false', () => {
  assert.equal(aggregateCase([{ matched: false }, { matched: UNKNOWN }, { matched: true }]), true);
  assert.equal(aggregateCase([{ matched: false }, { matched: UNKNOWN }]), UNKNOWN);
  assert.equal(aggregateCase([{ matched: false }]), false);
  assert.equal(aggregateCase([]), false);
});

test('runImpact: all cases x all changes, numeric key order', () => {
  const cases = [
    { requestKey: 'ADV-10', facts: fullCase({ location: 'inside' }) },
    { requestKey: 'ADV-2', facts: fullCase({ location: 'outside' }) },
    { requestKey: 'ADV-3', facts: null },
  ];
  const out = runImpact({ pack, changes, cases });
  assert.deepEqual(out.map((o) => o.requestKey), ['ADV-2', 'ADV-3', 'ADV-10']);
  assert.deepEqual(out.map((o) => o.matched), [false, UNKNOWN, true]);
  assert.equal(out[0].results.length, 2);
});

test('impact wording never uses eligibility or outcome language', () => {
  const all = Object.values(MESSAGES).join(' ');
  assert.doesNotMatch(all, /eligib|ineligib|refus|approv|grant|chance|likel|probab/i);
});

// ---- text extraction ----
test('extractSearchableText reads JSON-in-attribute content and drops scripts', () => {
  const html = '<html><head><title>T</title></head><body><nav>menu</nav><main><div data-props="{&quot;block&quot;:&quot;\\u003cp\\u003eFrom 1 January 2030, rules\\u0026nbsp;change.\\u003c/p\\u003e&quot;}"></div><p>Visible &amp; plain&rsquo;s text</p><script>var x = "secret";</script></main><footer>f</footer></body></html>';
  const t = extractSearchableText(html);
  assert.match(t, /From 1 January 2030, rules change\./);
  assert.match(t, /Visible & plain's text/);
  assert.doesNotMatch(t, /secret|menu|<p>/);
});

test('extractSearchableText without <main> uses the whole document; empty input gives empty text', () => {
  assert.equal(extractSearchableText('<p>Hello <b>world</b></p>'), 'Hello world');
  assert.equal(extractSearchableText(''), '');
  assert.equal(extractSearchableText(null), '');
});

test('decoders', () => {
  assert.equal(decodeEntities('&#65;&#x42;&amp;&unknownentity;&mdash;'), 'AB& -');
  assert.equal(decodeJsEscapes('a\\u0041\\nb\\"c\\/'), 'aA b"c/');
});

test('normaliseText and containsQuote', () => {
  assert.equal(normaliseText('  a​ ‘b’ “c” – d e  '), "a 'b' \"c\" - d e");
  assert.equal(containsQuote('The  quick brown fox.', 'quick   brown'), true);
  assert.equal(containsQuote('The quick brown fox.', 'quick red'), false);
  assert.equal(containsQuote('anything', '   '), false);
  assert.equal(sha256Hex('x').length, 64);
  assert.equal(TEXT_PARSER_VERSION, 'p1-text-v2');
});

// ---- the engine contains no country-specific code (packs are data) ----
test('src/engine has no country-specific strings', () => {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const files = readdirSync(dir).filter((f) => f.endsWith('.js'));
  assert.ok(files.length >= 7);
  const banned = /\bAU\b|AU-|AU500|Australia|Home Affairs|homeaffairs|immi\.|subclass|\bUK\b|gov\.uk|student-500/i;
  for (const f of files) {
    const src = readFileSync(path.join(dir, f), 'utf8');
    assert.doesNotMatch(src, banned, `${f} contains a country-specific string`);
  }
});

// ---- security review MEDIUM 1: linear-time parsing of untrusted HTML ----
test('pathological HTML (1 MB of unclosed openers) parses in well under 1 s each', () => {
  const MB = 1_000_000;
  for (const unit of ['<main ', '<!--', '<script ', '<style>', '<head ', '</main', '<a ', '&amp']) {
    const html = unit.repeat(Math.ceil(MB / unit.length));
    const t0 = performance.now();
    extractSearchableText(html);
    const ms = performance.now() - t0;
    assert.ok(ms < 1000, `${JSON.stringify(unit)} took ${ms.toFixed(0)} ms`);
  }
});

test('extractor equivalence: blocks, comments and <main> edge cases', () => {
  assert.equal(extractSearchableText('<header>H</header><head><title>x</title></head><p>A</p>'), 'H A');
  assert.equal(extractSearchableText('<p>A<!-- c --> B <!-- unclosed</p>'), 'A B <!-- unclosed');
  assert.equal(extractSearchableText('<SCRIPT type="x">bad()</SCRIPT ><p>ok</p><script>unclosed'), 'ok unclosed');
  assert.equal(extractSearchableText('<main id="m">one</main><main>two</main  >tail'), 'one two');
  assert.equal(extractSearchableText('<mainx>no</mainx><main>yes</main>'), 'yes');
  assert.equal(extractSearchableText('<main>never closed <b>x</b>'), 'never closed x');
  assert.equal(extractSearchableText('<main'), '<main');
});

test('input above MAX_HTML_CHARS is refused (empty text)', async () => {
  const { MAX_HTML_CHARS } = await import('../text.js');
  assert.equal(extractSearchableText('a'.repeat(MAX_HTML_CHARS + 1)), '');
});
