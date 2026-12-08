#!/usr/bin/env node
// Seed SAMPLE DATA on the ProofPass demo site (D-013). Dev tooling only, not part of the Forge app.
// Idempotent: every step checks before it creates. Run it again and it creates nothing.
// Credentials: FORGE_EMAIL + FORGE_API_TOKEN from the environment. They are never printed.
// No real personal data: test customers are the owner's own +alias addresses, labelled SAMPLE DATA.
//
// Usage: node tools/seed-demo.mjs            (seed + read-back verification)
//        node tools/seed-demo.mjs --verify   (read-back only, writes nothing)

const SITE = (process.env.DEMO_SITE || 'https://one-atlas-zugj.atlassian.net').replace(/\/$/, '');
if (!/^https:\/\/[a-z0-9-]+\.atlassian\.net$/.test(SITE)) {
  console.error('seed-demo: DEMO_SITE must be https://<name>.atlassian.net (credentials are only sent there)');
  process.exit(1);
}
const VERIFY_ONLY = process.argv.includes('--verify');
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
  const dupes = CUSTOMERS.filter((c) => (all.issues || []).filter((i) => i.fields?.summary === c.summary).length > 1);
  if (dupes.length) problems.push(`duplicate requests for ${dupes.map((d) => d.ref).join(',')}`);
  return { problems, reqs, total: (all.issues || []).length };
};

// ---------- main ----------
const me = await must('GET', '/rest/api/3/myself');
console.log(`site ${SITE} (${VERIFY_ONLY ? 'verify only' : 'seed'})`);
const project = await ensureProject(me.accountId);
const sd = await findServiceDesk();
console.log(`= service desk id ${sd.id} for ${PROJECT.key}`);
const rt = await pickRequestType(sd.id);
console.log(`= request type ${rt.id} "${rt.name}"`);
const accountIds = {};
for (const c of CUSTOMERS) accountIds[c.ref] = await ensureCustomer(sd.id, c);
for (const c of CUSTOMERS) await ensureRequest(sd.id, rt.id, c, accountIds[c.ref]);
const spaceId = await ensureSpace();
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
