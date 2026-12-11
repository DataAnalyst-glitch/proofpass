#!/usr/bin/env node
// Seed SAMPLE DATA on the ProofPass demo site (D-013). Dev tooling only, not part of the Forge app.
// Idempotent: every step checks before it creates. Run it again and it creates nothing.
// Credentials: FORGE_EMAIL + FORGE_API_TOKEN from the environment. They are never printed.
// No real personal data: test customers are the owner's own +alias addresses, labelled SAMPLE DATA.
//
// Usage: node tools/seed-demo.mjs            (seed + read-back verification)
//        node tools/seed-demo.mjs --verify   (read-back only, writes nothing)
//        node tools/seed-demo.mjs --reset-review          (DRY RUN: lists what a review reset would remove)
//        node tools/seed-demo.mjs --reset-review --apply  (removes ONLY ProofPass-created SAMPLE review data)
//        node tools/seed-demo.mjs --reset-review --only ADV-5 [--apply]  (the same, for ONE SAMPLE case; also removes the agent's draft marker, D-058)
//        node tools/seed-demo.mjs --universities          (DRY RUN: shows the Universities (D-056) sample values it would write)
//        node tools/seed-demo.mjs --universities --apply  (writes them to the SAMPLE cases ADV-5, ADV-2, ADV-3 on the demo site only)
// --reset-review scope (Phase 2 Part 1): on the SAMPLE cases (proofpass.case label SAMPLE DATA) only:
//   the proofpass.receipts property when every receipt in it is labelled SAMPLE DATA for that case; comments whose
//   proofpass.receipt property names one of those receipts and whose text is that receipt; PPW issues labelled proofpass + SAMPLE_DATA + its ppkey hash whose
//   proofpass.task property has sample=true and a SAMPLE request key; the proofpass.studentUpdates property when every
//   update in it is a SAMPLE DATA update for that case. Then the SAMPLE case facts are restored.
//   Everything else is listed as kept and never touched. The PPW project itself is kept. --apply runs on the demo site only.

// The demo site is NOT written in this file. It comes from the DEMO_SITE environment variable or from a gitignored local
// file tools/demo-site.local.json: { "demoSite": "https://<name>.atlassian.net" } (path override: DEMO_SITE_FILE).
// `--apply` is refused unless the target equals the demoSite in that local file.
const { readFileSync } = await import('node:fs');
const LOCAL_FILE = process.env.DEMO_SITE_FILE || new URL('./demo-site.local.json', import.meta.url);
const clean = (u) => String(u || '').replace(/\/$/, '');
let LOCAL_SITE = '';
try { LOCAL_SITE = clean(JSON.parse(readFileSync(LOCAL_FILE, 'utf8')).demoSite); } catch { LOCAL_SITE = ''; }
const SITE = clean(process.env.DEMO_SITE) || LOCAL_SITE;
if (!/^https:\/\/[a-z0-9-]+\.atlassian\.net$/.test(SITE)) {
  console.error('seed-demo: set DEMO_SITE or tools/demo-site.local.json to https://<name>.atlassian.net (credentials are only sent there)');
  process.exit(1);
}
if (process.argv.includes('--apply') && SITE !== LOCAL_SITE) {
  console.error('seed-demo: --apply is allowed only on the demo site named in tools/demo-site.local.json (not set, or a different site)');
  process.exit(1);
}
const VERIFY_ONLY = process.argv.includes('--verify');
const RESET_REVIEW = process.argv.includes('--reset-review');
const APPLY = process.argv.includes('--apply');
const UNIVERSITIES = process.argv.includes('--universities');
const ONLY = (() => { const i = process.argv.indexOf('--only'); const v = i >= 0 ? process.argv[i + 1] : null; if (i >= 0 && !/^[A-Z][A-Z0-9_]+-[1-9][0-9]*$/.test(v ?? '')) { console.error('seed-demo: --only needs a request key such as ADV-5'); process.exit(1); } return v; })();
// The follow-up project is created on the PRIMARY demo site only (owner instruction: never on the build site).
const PPW = { key: 'PPW', name: 'ProofPass Work' };
const PPW_SITE = LOCAL_SITE;
const PPW_TEMPLATES = ['com.pyxis.greenhopper.jira:gh-simplified-agility-kanban', 'com.pyxis.greenhopper.jira:gh-simplified-agility-scrum'];
const PROJECT = { key: 'ADV', name: 'ProofPass Advisory' };
const SPACE = { key: 'PPDOS', name: 'ProofPass Dossiers – SAMPLE DATA' };
// Test customers are +aliases of the owner's own FORGE_EMAIL, built at run time so no address is committed to Git.
const alias = (tag) => {
  const [local, domain] = String(process.env.FORGE_EMAIL || '').split('@');
  if (!local || !domain) { console.error('seed-demo: FORGE_EMAIL must be set'); process.exit(1); }
  return `${local.split('+')[0]}+${tag}@${domain}`;
};
const CUSTOMERS = [
  { ref: 'student1', email: alias('student1'), displayName: 'Test Student One – SAMPLE DATA',
    summary: 'SAMPLE DATA – Test Student One – AU 500 case' },
  { ref: 'student2', email: alias('student2'), displayName: 'Test Student Two – SAMPLE DATA',
    summary: 'SAMPLE DATA – Test Student Two – AU 500 case' },
];
const TEMPLATES = [
  'com.atlassian.servicedesk:simplified-general-service-desk-it',
  'com.atlassian.servicedesk:simplified-it-service-management',
];
const DESCRIPTION = 'SAMPLE DATA – ProofPass Codegeist demo. Contains no real personal data.';

// Phase 1 (P360-24): SAMPLE cases + case facts (issue property proofpass.case). Facts and the
// hand-written expected impact come from app/packs/au-500.sample-cases.json and are validated with
// the engine's case validator before any write. ADV-3..ADV-10 are raised by the admin (no customers).
const { createHash } = await import('node:crypto');
const { readFile } = await import('node:fs/promises');
const { validateCase } = await import('../app/src/engine/case.js');
const { default: PACK } = await import('../app/src/packs/au-500.pack.js');
const SAMPLES = JSON.parse(await readFile(new URL('../app/packs/au-500.sample-cases.json', import.meta.url), 'utf8'));
const CASE_PROPERTY = 'proofpass.case';
const ADMIN_CASES = SAMPLES.cases
  .filter((c) => !['ADV-1', 'ADV-2'].includes(c.requestKey))
  .map((c) => ({ ref: c.requestKey, summary: `SAMPLE DATA – Sample case ${c.requestKey.split('-')[1].padStart(2, '0')} – AU 500 case` }));
const SHOW_EXPECTED = process.argv.includes('--expected');

const created = [];
const mask = (id) => (typeof id === 'string' && id ? 'account ok' : 'no account');
// Error output: HTTP status + Jira error messages only (never whole bodies, which may contain emails).
const safeErr = (d) => JSON.stringify(d?.errorMessages ?? d?.errorMessage ?? d?.errors ?? '').slice(0, 200);
const die = (msg) => { console.error(`seed-demo: ${msg}`); process.exit(1); };

const auth = () => {
  const { FORGE_EMAIL: e, FORGE_API_TOKEN: t } = process.env;
  if (!e || !t) die('FORGE_EMAIL and FORGE_API_TOKEN must be set');
  return `Basic ${Buffer.from(`${e}:${t}`).toString('base64')}`;
};

const call = async (method, path, body, extra = {}) => {
  const res = await fetch(`${SITE}${path}`, {
    method,
    headers: { Authorization: auth(), Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...extra },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text.slice(0, 200) }; }
  return { status: res.status, ok: res.ok, data };
};
const must = async (...args) => {
  const r = await call(...args);
  if (!r.ok) die(`${args[0]} ${args[1].split('?')[0]} -> HTTP ${r.status} ${safeErr(r.data)}`);
  return r.data;
};
const EXP = { 'X-ExperimentalApi': 'opt-in' };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- steps ----------
const ensureProject = async (leadAccountId) => {
  const got = await call('GET', `/rest/api/3/project/${PROJECT.key}`);
  if (got.ok) { console.log(`= project ${PROJECT.key} exists (id ${got.data.id}, type ${got.data.projectTypeKey})`); return got.data; }
  if (VERIFY_ONLY) die(`project ${PROJECT.key} missing`);
  let last;
  for (const projectTemplateKey of TEMPLATES) {
    last = await call('POST', '/rest/api/3/project', {
      key: PROJECT.key, name: PROJECT.name, projectTypeKey: 'service_desk', projectTemplateKey,
      leadAccountId, assigneeType: 'UNASSIGNED', description: DESCRIPTION,
    });
    if (last.ok) { created.push(`project ${PROJECT.key}`); console.log(`+ project ${PROJECT.key} created (id ${last.data.id}, template ${projectTemplateKey})`); return { id: String(last.data.id) }; }
    console.log(`  template ${projectTemplateKey} -> HTTP ${last.status}`);
  }
  die(`could not create project: HTTP ${last?.status} ${safeErr(last?.data)}`);
};

const findServiceDesk = async () => {
  for (let i = 0; i < 10; i += 1) {
    const sd = await must('GET', '/rest/servicedeskapi/servicedesk?limit=100');
    const hit = (sd.values || []).find((v) => v.projectKey === PROJECT.key);
    if (hit) return hit;
    await pause(3000);
  }
  return die('service desk for ADV not found');
};

const pickRequestType = async (sdId) => {
  const rt = await must('GET', `/rest/servicedeskapi/servicedesk/${sdId}/requesttype?limit=100`);
  const vals = rt.values || [];
  if (!vals.length) die('no request types');
  return vals.find((v) => /submit a request|get it help|general|question|ask a question/i.test(v.name)) || vals[0];
};

// Full pagination, exact email match (the query filter and JQL lag behind new data, so they are not used for idempotency).
const findCustomerInDesk = async (sdId, email) => {
  for (let start = 0; start < 5000; start += 50) {
    const r = await call('GET', `/rest/servicedeskapi/servicedesk/${sdId}/customer?start=${start}&limit=50`, null, EXP);
    if (!r.ok) return null;
    const hit = (r.data.values || []).find((u) => (u.emailAddress || '').toLowerCase() === email.toLowerCase());
    if (hit) return hit;
    if (r.data.isLastPage !== false) return null;
  }
  return null;
};

const findUserByEmail = async (email) => {
  const r = await call('GET', `/rest/api/3/user/search?query=${encodeURIComponent(email)}&maxResults=10`);
  if (!r.ok) return null;
  const list = Array.isArray(r.data) ? r.data : [];
  // Exact email match only: never fall back to some other single search result.
  return list.find((u) => (u.emailAddress || '').toLowerCase() === email.toLowerCase()) || null;
};

// The reporter of this customer's SAMPLE request, if it exists (read directly, no search index).
const reporterOfRequest = async (c) => {
  const issue = await findRequest(c.summary);
  if (!issue) return null;
  const req = await must('GET', `/rest/servicedeskapi/request/${issue.key}`);
  return (req.reporter?.emailAddress || '').toLowerCase() === c.email.toLowerCase() ? req.reporter.accountId : null;
};

const ensureCustomer = async (sdId, c) => {
  // A SAMPLE request already raised on this customer's behalf proves they are an ADV customer.
  const reporter = await reporterOfRequest(c);
  if (reporter) { console.log(`= customer ${c.ref} is reporter of its SAMPLE request (${mask(reporter)}); no change`); return reporter; }
  const inDesk = await findCustomerInDesk(sdId, c.email);
  if (inDesk) { console.log(`= customer ${c.ref} already in ADV (${mask(inDesk.accountId)})`); return inDesk.accountId; }
  if (VERIFY_ONLY) die(`customer ${c.ref} not in ADV`);
  let accountId = (await findUserByEmail(c.email))?.accountId;
  if (accountId) console.log(`= ${c.ref} account exists on site (${mask(accountId)})`);
  else {
    const r = await call('POST', '/rest/servicedeskapi/customer', { email: c.email, displayName: c.displayName });
    if (r.ok) { accountId = r.data.accountId; created.push(`customer ${c.ref}`); console.log(`+ customer ${c.ref} created (${mask(accountId)})`); }
    else {
      accountId = (await findUserByEmail(c.email))?.accountId;
      if (!accountId) die(`customer ${c.ref}: create HTTP ${r.status} ${safeErr(r.data)} and exact-email lookup failed`);
      console.log(`= ${c.ref} existing account found after create refused (${mask(accountId)})`);
    }
  }
  await must('POST', `/rest/servicedeskapi/servicedesk/${sdId}/customer`, { accountIds: [accountId] }, EXP);
  created.push(`add ${c.ref} to ADV`);
  console.log(`+ ${c.ref} added to ADV customers`);
  return accountId;
};

// Reads ADV-1, ADV-2, ... directly (no search index), stopping after 3 consecutive missing keys.
const listProjectIssues = async () => {
  const out = [];
  for (let n = 1, misses = 0; n <= 500 && misses < 3; n += 1) {
    const r = await call('GET', `/rest/api/3/issue/${PROJECT.key}-${n}?fields=summary`);
    if (r.ok) { misses = 0; out.push({ key: r.data.key, fields: r.data.fields }); } else misses += 1;
  }
  return out;
};
const findRequest = async (summary) => (await listProjectIssues()).find((i) => i.fields?.summary === summary) || null;

const ensureRequest = async (sdId, requestTypeId, c, accountId) => {
  const existing = await findRequest(c.summary);
  if (existing) { console.log(`= request ${existing.key} exists for ${c.ref}`); return existing.key; }
  if (VERIFY_ONLY) die(`request for ${c.ref} missing`);
  const r = await must('POST', '/rest/servicedeskapi/request', {
    serviceDeskId: String(sdId), requestTypeId: String(requestTypeId), raiseOnBehalfOf: accountId,
    requestFieldValues: { summary: c.summary, description: DESCRIPTION },
  });
  created.push(`request ${r.issueKey}`);
  console.log(`+ request ${r.issueKey} created for ${c.ref}`);
  return r.issueKey;
};

const ensureSpace = async () => {
  const got = await must('GET', `/wiki/api/v2/spaces?keys=${SPACE.key}`);
  if (got.results?.length) { console.log(`= space ${SPACE.key} exists (id ${got.results[0].id})`); return got.results[0].id; }
  if (VERIFY_ONLY) die(`space ${SPACE.key} missing`);
  let r = await call('POST', '/wiki/api/v2/spaces', { key: SPACE.key, name: SPACE.name, description: { value: DESCRIPTION, representation: 'plain' } });
  if (!r.ok) {
    console.log(`  v2 space create -> HTTP ${r.status}; trying v1`);
    r = await call('POST', '/wiki/rest/api/space', { key: SPACE.key, name: SPACE.name, description: { plain: { value: DESCRIPTION, representation: 'plain' } } });
  }
  if (!r.ok) die(`space create HTTP ${r.status} ${safeErr(r.data)}`);
  created.push(`space ${SPACE.key}`);
  console.log(`+ space ${SPACE.key} created (id ${r.data.id})`);
  return r.data.id;
};

// Admin-raised SAMPLE request (reporter = the admin running the seed). Idempotent by exact summary.
const ensureAdminRequest = async (sdId, requestTypeId, c) => {
  const existing = await findRequest(c.summary);
  if (existing) { console.log(`= request ${existing.key} exists for ${c.ref}`); return existing.key; }
  if (VERIFY_ONLY) die(`request for ${c.ref} missing`);
  const r = await must('POST', '/rest/servicedeskapi/request', {
    serviceDeskId: String(sdId), requestTypeId: String(requestTypeId),
    requestFieldValues: { summary: c.summary, description: DESCRIPTION },
  });
  created.push(`request ${r.issueKey}`);
  console.log(`+ request ${r.issueKey} created for ${c.ref}`);
  return r.issueKey;
};

// Deep, key-order-independent comparison (a replacer ARRAY would also drop nested keys, e.g. checklist entries).
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
const stable = (o) => JSON.stringify(canon(o ?? null));
const VOPTS = { packId: PACK.packId, caseSchema: PACK.caseSchema, checklistItems: PACK.checklist ?? [], universities: PACK.universities ?? null };
const ensureCaseFacts = async (key, facts) => {
  const got = await call('GET', `/rest/api/3/issue/${key}/properties/${CASE_PROPERTY}`);
  // Universities (D-056) are not part of the fixture; keep any valid ones already stored so seeding and reset never wipe them.
  const keep = got.ok && Array.isArray(got.data?.value?.universities) && !('universities' in facts) ? { universities: got.data.value.universities } : {};
  const v = validateCase({ ...facts, ...keep }, VOPTS);
  if (!v.ok) die(`${key}: invalid SAMPLE facts: ${v.errors.join('; ')}`);
  if (got.ok && stable(got.data.value) === stable(v.value)) { console.log(`= ${key} ${CASE_PROPERTY} unchanged`); return; }
  if (VERIFY_ONLY) { console.log(`! ${key} ${CASE_PROPERTY} ${got.ok ? 'differs' : 'missing'}`); return; }
  await must('PUT', `/rest/api/3/issue/${key}/properties/${CASE_PROPERTY}`, v.value);
  created.push(`facts ${key}`);
  console.log(`+ ${key} ${CASE_PROPERTY} ${got.ok ? 'updated' : 'set'}`);
};

// Phase 2 Part 1: team-managed follow-up project for confirmed reviews (idempotent; demo site only).
const ensurePpwProject = async (leadAccountId) => {
  if (!PPW_SITE || SITE !== PPW_SITE) { console.log(`= ${PPW.key} not created on ${SITE} (demo site only)`); return null; }
  const got = await call('GET', `/rest/api/3/project/${PPW.key}`);
  if (got.ok) { console.log(`= project ${PPW.key} exists (id ${got.data.id}, style ${got.data.style ?? 'unknown'})`); return got.data; }
  if (VERIFY_ONLY) { console.log(`! project ${PPW.key} missing`); return null; }
  let last;
  for (const projectTemplateKey of PPW_TEMPLATES) {
    last = await call('POST', '/rest/api/3/project', {
      key: PPW.key, name: PPW.name, projectTypeKey: 'software', projectTemplateKey, leadAccountId, assigneeType: 'UNASSIGNED',
      description: 'SAMPLE DATA – ProofPass follow-up tasks created when a counsellor confirms a review. Contains no real personal data.',
    });
    if (last.ok) { created.push(`project ${PPW.key}`); console.log(`+ project ${PPW.key} created (id ${last.data.id}, template ${projectTemplateKey})`); return { id: String(last.data.id) }; }
    console.log(`  template ${projectTemplateKey} -> HTTP ${last.status} ${safeErr(last.data)}`);
  }
  die(`could not create project ${PPW.key}: HTTP ${last?.status} ${safeErr(last?.data)}`);
};

// ---------- --reset-review (scoped; dry run unless --apply) ----------
const RECEIPT_ID = /^rcpt-[0-9a-f]{16}$/;
const ppkey = (idem) => `ppkey-${createHash('sha256').update(idem).digest('hex').slice(0, 12)}`;
const resetReview = async () => {
  // --apply only on the demo site where ProofPass created these items (security review L5).
  if (APPLY && SITE !== PPW_SITE) { console.error('reset-review --apply is allowed only on the demo site'); process.exit(1); }
  const sampleKeys = new Set();
  const sampleReceiptIds = new Map(); // requestKey -> Set(receiptId) from that case's SAMPLE receipts
  const plan = { receipts: [], updates: [], drafts: [], comments: [], tasks: [], kept: [] };
  for (const c of SAMPLES.cases) {
    const key = c.requestKey;
    if (ONLY && key !== ONLY) continue;
    const facts = await call('GET', `/rest/api/3/issue/${key}/properties/${CASE_PROPERTY}`);
    if (!facts.ok || facts.data?.value?.label !== 'SAMPLE DATA') { plan.kept.push(`${key}: not a SAMPLE case on this site, untouched`); continue; }
    sampleKeys.add(key);
    const rec = await call('GET', `/rest/api/3/issue/${key}/properties/proofpass.receipts`);
    if (rec.ok) {
      const receipts = Array.isArray(rec.data?.value?.receipts) ? rec.data.value.receipts : null;
      if (receipts && receipts.every((r) => r?.label === 'SAMPLE DATA' && RECEIPT_ID.test(r?.receiptId ?? '') && r?.requestKey === key)) {
        plan.receipts.push({ key, count: receipts.length });
        sampleReceiptIds.set(key, new Set(receipts.map((r) => r.receiptId)));
      }
      else plan.kept.push(`${key}: proofpass.receipts has non-SAMPLE content, kept`);
    }
    // Student updates (Phase 2 Part 2): removed only when EVERY update is a ProofPass SAMPLE update for this case.
    const su = await call('GET', `/rest/api/3/issue/${key}/properties/proofpass.studentUpdates`);
    if (su.ok) {
      const ups = Array.isArray(su.data?.value?.updates) ? su.data.value.updates : null;
      if (su.data?.value?.schema === 1 && ups && ups.every((u) => u?.label === 'SAMPLE DATA' && u?.requestKey === key && /^upd-[0-9a-f]{16}$/.test(u?.updateId ?? ''))) plan.updates.push({ key, count: ups.length });
      else plan.kept.push(`${key}: proofpass.studentUpdates has non-SAMPLE content, kept`);
    }
    // D-058: a draft marker saved by the Rovo agent (no student text in it); removed only when it is a valid SAMPLE marker for this case.
    const dm = await call('GET', `/rest/api/3/issue/${key}/properties/proofpass.draftUpdate`);
    if (dm.ok) {
      const v = dm.data?.value;
      if (v?.schema === 1 && v?.requestKey === key && v?.via === 'rovo-agent' && v?.label === 'SAMPLE DATA') plan.drafts.push({ key });
      else plan.kept.push(`${key}: proofpass.draftUpdate is not a SAMPLE agent marker, kept`);
    }
    let startAt = 0;
    let kept = 0;
    for (;;) {
      const page = await must('GET', `/rest/api/3/issue/${key}/comment?startAt=${startAt}&maxResults=100&expand=properties`);
      for (const cm of page.comments ?? []) {
        const prop = (cm.properties ?? []).find((p) => p.key === 'proofpass.receipt')?.value;
        // A comment is removed only if its receipt is one of THIS case's SAMPLE receipts AND its body is a ProofPass receipt.
        const firstText = cm.body?.content?.[0]?.content?.[0]?.text ?? '';
        if (prop?.sample === true && sampleReceiptIds.get(key)?.has(prop?.receiptId) && firstText.startsWith(`ProofPass Decision Receipt ${prop.receiptId}`)) plan.comments.push({ key, id: cm.id, receiptId: prop.receiptId });
        else kept += 1;
      }
      startAt += (page.comments ?? []).length;
      if (!page.comments?.length || startAt >= (page.total ?? 0)) break;
    }
    if (kept) plan.kept.push(`${key}: ${kept} other comment(s) kept`);
  }
  const ppw = await call('GET', `/rest/api/3/project/${PPW.key}`);
  if (ppw.ok) {
    const all = await must('GET', `/rest/api/3/search/jql?jql=${encodeURIComponent(`project = "${PPW.key}" ORDER BY key ASC`)}&maxResults=100&fields=labels&properties=proofpass.task`);
    for (const i of all.issues ?? []) {
      const t = i.properties?.['proofpass.task'];
      const labels = i.fields?.labels ?? [];
      const idem = `${t?.requestKey}|${t?.ruleId}|${t?.ruleVersion}`;
      // The task's own idempotency label must equal the hash of its property (cannot be forged by editing one of them).
      if (labels.includes('proofpass') && labels.includes('SAMPLE_DATA') && t?.sample === true && sampleKeys.has(t?.requestKey)
        && t?.idempotencyKey === idem && labels.includes(ppkey(idem))) plan.tasks.push({ key: i.key, requestKey: t.requestKey, ruleId: t.ruleId });
      else plan.kept.push(`${i.key}: not a ProofPass SAMPLE task, kept`);
    }
  } else plan.kept.push(`project ${PPW.key} not found on this site`);

  console.log(`\n--- reset-review ${APPLY ? 'APPLY' : 'DRY RUN (nothing deleted; add --apply)'} on ${SITE} ---`);
  for (const r of plan.receipts) console.log(`- property proofpass.receipts on ${r.key} (${r.count} SAMPLE receipt(s))`);
  for (const u of plan.updates) console.log(`- property proofpass.studentUpdates on ${u.key} (${u.count} SAMPLE student update(s))`);
  for (const d of plan.drafts) console.log(`- property proofpass.draftUpdate on ${d.key} (SAMPLE draft marker)`);
  for (const c of plan.comments) console.log(`- internal comment ${c.id} on ${c.key} (receipt ${c.receiptId})`);
  for (const t of plan.tasks) console.log(`- PPW task ${t.key} (for ${t.requestKey}, ${t.ruleId})`);
  for (const k of plan.kept) console.log(`  kept: ${k}`);
  console.log(`would remove: ${plan.receipts.length} receipt properties, ${plan.updates.length} student-update properties, ${plan.drafts.length} draft markers, ${plan.comments.length} comments, ${plan.tasks.length} PPW tasks`);
  console.log(`note: demo review metrics live in Forge storage; reset them with "Reset demo metrics (Jira admin)" on the Today's Desk page (D-031).`);
  if (!APPLY) return plan;
  for (const c of plan.comments) await must('DELETE', `/rest/api/3/issue/${c.key}/comment/${c.id}`);
  for (const r of plan.receipts) await must('DELETE', `/rest/api/3/issue/${r.key}/properties/proofpass.receipts`);
  for (const u of plan.updates) await must('DELETE', `/rest/api/3/issue/${u.key}/properties/proofpass.studentUpdates`);
  for (const d of plan.drafts) await must('DELETE', `/rest/api/3/issue/${d.key}/properties/proofpass.draftUpdate`);
  for (const t of plan.tasks) await must('DELETE', `/rest/api/3/issue/${t.key}?deleteSubtasks=false`);
  for (const c of SAMPLES.cases) if (sampleKeys.has(c.requestKey)) await ensureCaseFacts(c.requestKey, c.facts);
  console.log(`removed: ${plan.receipts.length} receipt properties, ${plan.updates.length} student-update properties, ${plan.comments.length} comments, ${plan.tasks.length} PPW tasks; SAMPLE case facts restored`);
  return plan;
};

const printExpected = () => {
  const short = (id) => id.split('-').slice(0, 2).join('-');
  const rules = PACK.rules.map((r) => r.ruleId);
  const fmt = (m) => (m === true ? 'MATCH' : m === 'unknown' ? 'unknown' : '-');
  console.log('\n--- EXPECTED impact (hand-written in app/packs/au-500.sample-cases.json, before any engine run) ---');
  console.log(['case  ', 'location', 'visa       ', 'famNow', 'famLater', 'CASE   ', ...rules.map(short), 'checklist (expected display)'].join(' | '));
  for (const c of SAMPLES.cases) {
    const f = c.facts;
    console.log([c.requestKey.padEnd(6), f.applicationLocation.padEnd(8), f.currentVisa.padEnd(11), String(f.includesFamilyNow).padEnd(6), String(f.familyJoinLater).padEnd(8),
      fmt(c.expected.matched).padEnd(7), ...rules.map((r) => fmt(c.expected.rules[r]).padEnd(8)),
      Object.entries(c.expected.checklist ?? {}).map(([k, v]) => `${k}=${v}`).join(', ') || '-'].join(' | '));
  }
};

// ---------- verification (read-back) ----------
const verify = async (sdId, accountIds) => {
  const problems = [];
  const reqs = {};
  for (const c of CUSTOMERS) {
    const issue = await findRequest(c.summary);
    if (!issue) { problems.push(`no request for ${c.ref}`); continue; }
    reqs[c.ref] = issue.key;
    const req = await must('GET', `/rest/servicedeskapi/request/${issue.key}`);
    if (req.reporter?.accountId !== accountIds[c.ref]) problems.push(`${issue.key} reporter is not ${c.ref}`);
    if (String(req.serviceDeskId) !== String(sdId)) problems.push(`${issue.key} wrong desk`);
  }
  // The desk customer-list API does not show customers added via API on this site, so membership is
  // proven by the reporter (request raised on their behalf in ADV); portal access is checked live (OWNER CHECK D).
  for (const c of CUSTOMERS) if ((await reporterOfRequest(c)) !== accountIds[c.ref]) problems.push(`${c.ref} is not the reporter of its request`);
  const all = { issues: await listProjectIssues() };
  const nonSample = (all.issues || []).filter((i) => !String(i.fields?.summary).startsWith('SAMPLE DATA'));
  if (nonSample.length) problems.push(`${nonSample.length} ADV issue(s) not labelled SAMPLE DATA`);
  for (const c of SAMPLES.cases) {
    const p = await call('GET', `/rest/api/3/issue/${c.requestKey}/properties/${CASE_PROPERTY}`);
    if (!p.ok || stable(p.data.value) !== stable(c.facts)) problems.push(`${c.requestKey} ${CASE_PROPERTY} missing or different`);
  }
  const dupes = [...CUSTOMERS, ...ADMIN_CASES].filter((c) => (all.issues || []).filter((i) => i.fields?.summary === c.summary).length > 1);
  if (dupes.length) problems.push(`duplicate requests for ${dupes.map((d) => d.ref).join(',')}`);
  return { problems, reqs, total: (all.issues || []).length };
};

// ---------- --universities (optional; dry run unless --apply; demo site only) ----------
const UNIVERSITY_SAMPLES = {
  'ADV-5': [{ id: 'queensland', status: 'applied' }, { id: 'melbourne', status: 'applied' }],
  'ADV-2': [{ id: 'sydney', status: 'considering' }],
  'ADV-3': [{ id: 'monash', status: 'applied' }],
};
const ensureUniversities = async () => {
  if (APPLY && SITE !== PPW_SITE) die('--universities --apply is allowed only on the demo site');
  console.log(`\n--- universities ${APPLY ? 'APPLY' : 'DRY RUN (nothing written; add --apply)'} on ${SITE} ---`);
  for (const [key, list] of Object.entries(UNIVERSITY_SAMPLES)) {
    const got = await call('GET', `/rest/api/3/issue/${key}/properties/${CASE_PROPERTY}`);
    if (!got.ok || got.data?.value?.label !== 'SAMPLE DATA') { console.log(`! ${key}: not a SAMPLE case on this site, untouched`); continue; }
    const v = validateCase({ ...got.data.value, universities: list }, VOPTS);
    if (!v.ok) die(`${key}: ${v.errors.join('; ')}`);
    if (stable(got.data.value) === stable(v.value)) { console.log(`= ${key} universities unchanged`); continue; }
    console.log(`${APPLY ? '+' : '~'} ${key} universities ${list.map((u) => `${u.id} (${u.status})`).join(', ')}${APPLY ? '' : ' (would be written)'}`);
    if (APPLY) await must('PUT', `/rest/api/3/issue/${key}/properties/${CASE_PROPERTY}`, v.value);
  }
};

// ---------- main ----------
const me = await must('GET', '/rest/api/3/myself');
console.log(`site ${SITE} (${RESET_REVIEW ? 'reset-review' : VERIFY_ONLY ? 'verify only' : 'seed'})`);
if (RESET_REVIEW) { await resetReview(); process.exit(0); }
if (UNIVERSITIES) { await ensureUniversities(); process.exit(0); }
const project = await ensureProject(me.accountId);
const sd = await findServiceDesk();
console.log(`= service desk id ${sd.id} for ${PROJECT.key}`);
const rt = await pickRequestType(sd.id);
console.log(`= request type ${rt.id} "${rt.name}"`);
const accountIds = {};
for (const c of CUSTOMERS) accountIds[c.ref] = await ensureCustomer(sd.id, c);
for (const c of CUSTOMERS) await ensureRequest(sd.id, rt.id, c, accountIds[c.ref]);
if (SHOW_EXPECTED) printExpected();
const sampleKeys = {};
for (const c of ADMIN_CASES) sampleKeys[c.ref] = await ensureAdminRequest(sd.id, rt.id, c);
const keyMismatch = Object.entries(sampleKeys).filter(([ref, key]) => ref !== key);
if (keyMismatch.length) die(`SAMPLE case keys differ from the expected table: ${keyMismatch.map(([r, k]) => `${r}->${k}`).join(', ')} (update app/packs/au-500.sample-cases.json, do not guess)`);
const studentKeys = { 'ADV-1': CUSTOMERS[0].summary, 'ADV-2': CUSTOMERS[1].summary };
for (const c of SAMPLES.cases) {
  if (studentKeys[c.requestKey] && (await findRequest(studentKeys[c.requestKey]))?.key !== c.requestKey) die(`${c.requestKey} is not the expected student request`);
  await ensureCaseFacts(c.requestKey, c.facts);
}
const spaceId = await ensureSpace();
await ensurePpwProject(me.accountId);
const v = await verify(sd.id, accountIds);

const appId = 'd6096dee-2356-4cb9-8dd5-cf091e5756f5';
console.log('\n--- read-back ---');
console.log(`project ${PROJECT.key} id ${project.id}; service desk ${sd.id}; request type ${rt.id}; space ${SPACE.key} id ${spaceId}`);
console.log(`requests: ${Object.entries(v.reqs).map(([k, key]) => `${k}=${key}`).join(', ')}; ADV issues total ${v.total}`);
console.log(`portal: ${SITE}/servicedesk/customer/portal/${sd.id}`);
for (const key of Object.values(v.reqs)) console.log(`portal ${key}: ${SITE}/servicedesk/customer/portal/${sd.id}/${key}`);
console.log(`Today's Desk queue page: ${SITE}/jira/servicedesk/projects/${PROJECT.key}/queues (open Apps / "Today's Desk" in the sidebar; dev env id is in the URL)`);
console.log(`app id ${appId}`);
console.log(`created this run: ${created.length}${created.length ? ` (${created.join('; ')})` : ''}`);
console.log(v.problems.length ? `VERIFY FAILED: ${v.problems.join('; ')}` : 'VERIFY OK');
process.exit(v.problems.length ? 2 : 0);
