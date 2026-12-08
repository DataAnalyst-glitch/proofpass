#!/usr/bin/env node
// P360 build-tracking helper (dev tooling only, not part of the Forge app).
// Credentials: FORGE_EMAIL + FORGE_API_TOKEN from the environment. Never printed.
// Site: P360_SITE (default https://pvenkat.atlassian.net). Project: P360_KEY (default P360).
//
// Usage:
//   node tools/p360.mjs list [--jql "<jql>"]
//   node tools/p360.mjs create --type <Task|Epic> --summary "<text>" [--parent P360-1] [--description "<text>"] [--labels a,b]
//   node tools/p360.mjs transition <KEY> "<status name>"
//   node tools/p360.mjs comment <KEY> "<text>"

const SITE = (process.env.P360_SITE || 'https://pvenkat.atlassian.net').replace(/\/$/, '');
const PROJECT = process.env.P360_KEY || 'P360';
if (!/^https:\/\/[a-z0-9-]+\.atlassian\.net$/.test(SITE)) {
  console.error('p360: P360_SITE must be https://<name>.atlassian.net (credentials are only sent there)');
  process.exit(1);
}
const KEY_RE = /^[A-Z][A-Z0-9_]+-[1-9][0-9]*$/;

const fail = (msg) => {
  console.error(`p360: ${msg}`);
  process.exit(1);
};

const authHeader = () => {
  const { FORGE_EMAIL: email, FORGE_API_TOKEN: token } = process.env;
  if (!email || !token) fail('FORGE_EMAIL and FORGE_API_TOKEN must be set in the environment');
  return `Basic ${Buffer.from(`${email}:${token}`).toString('base64')}`;
};

export const jira = async (method, path, body) => {
  const res = await fetch(`${SITE}${path}`, {
    method,
    headers: {
      Authorization: authHeader(),
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text.slice(0, 300) };
  }
  if (!res.ok) {
    const detail = JSON.stringify(data.errorMessages || data.errors || data.message || data.raw || data);
    throw new Error(`${method} ${path} -> HTTP ${res.status} ${detail}`);
  }
  return data;
};

export const adf = (text) => ({
  type: 'doc',
  version: 1,
  content: String(text)
    .split('\n')
    .map((line) => (line ? { type: 'paragraph', content: [{ type: 'text', text: line }] } : { type: 'paragraph' })),
});

const parseFlags = (args) => {
  const flags = {};
  const positional = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i].startsWith('--')) {
      flags[args[i].slice(2)] = args[i + 1];
      i += 1;
    } else positional.push(args[i]);
  }
  return { flags, positional };
};

const requireKey = (key) => {
  if (!KEY_RE.test(key || '')) fail(`invalid issue key: ${key}`);
  return key;
};

const commands = {
  async list({ flags }) {
    const jql = flags.jql || `project = ${PROJECT} ORDER BY key ASC`;
    const params = new URLSearchParams({ jql, maxResults: '100', fields: 'summary,status,issuetype,parent' });
    const data = await jira('GET', `/rest/api/3/search/jql?${params}`);
    for (const i of data.issues || []) {
      const parent = i.fields.parent ? ` (parent ${i.fields.parent.key})` : '';
      console.log(`${i.key}\t${i.fields.issuetype?.name}\t${i.fields.status?.name}\t${i.fields.summary}${parent}`);
    }
  },
  async create({ flags }) {
    if (!flags.summary) fail('--summary is required');
    const fields = {
      project: { key: PROJECT },
      issuetype: { name: flags.type || 'Task' },
      summary: flags.summary,
    };
    if (flags.description) fields.description = adf(flags.description);
    if (flags.parent) fields.parent = { key: requireKey(flags.parent) };
    if (flags.labels) fields.labels = flags.labels.split(',').map((s) => s.trim()).filter(Boolean);
    const created = await jira('POST', '/rest/api/3/issue', { fields });
    console.log(`created ${created.key}\t${SITE}/browse/${created.key}`);
  },
  async transition({ positional }) {
    const [key, target] = positional;
    requireKey(key);
    if (!target) fail('target status name is required');
    const { transitions = [] } = await jira('GET', `/rest/api/3/issue/${key}/transitions`);
    const match = transitions.find(
      (t) => t.to?.name?.toLowerCase() === target.toLowerCase() || t.name.toLowerCase() === target.toLowerCase(),
    );
    if (!match) fail(`no transition to "${target}". Available: ${transitions.map((t) => t.to?.name).join(', ')}`);
    await jira('POST', `/rest/api/3/issue/${key}/transitions`, { transition: { id: match.id } });
    console.log(`transitioned ${key} -> ${match.to?.name}`);
  },
  async comment({ positional }) {
    const [key, ...rest] = positional;
    requireKey(key);
    const text = rest.join(' ');
    if (!text) fail('comment text is required');
    const c = await jira('POST', `/rest/api/3/issue/${key}/comment`, { body: adf(text) });
    console.log(`commented on ${key} (comment ${c.id})`);
  },
};

const isMain = import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('p360.mjs');
if (isMain) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!commands[cmd]) fail('usage: list | create | transition | comment (see header of tools/p360.mjs)');
  commands[cmd](parseFlags(rest)).catch((e) => fail(e.message));
}
