import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  Checkbox,
  DynamicTable,
  EmptyState,
  Heading,
  Inline,
  Label,
  Link,
  Lozenge,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  TextArea,
  Textfield,
  Tooltip,
  RadioGroup,
  xcss,
} from '@forge/react';
import { invoke, rovo, view } from '@forge/bridge';
import { reviewedTail, showOwnDeskHeading } from '../domain/desk-display.js';

// Display only: every value (impact, rank, chips, checklist status) is computed server-side.
const tile = xcss({ backgroundColor: 'elevation.surface.sunken', padding: 'space.200', borderRadius: 'border.radius.200', minWidth: '200px' });
const edge = { padding: 'space.200', borderRadius: 'border.radius.200', borderStyle: 'solid', borderWidth: 'border.width' };
// Card tints: very light Atlassian accent "subtlest" tokens, no border, no shadow. Text stays the default dark neutral.
const tileBase = { padding: 'space.250', borderRadius: 'border.radius.200', width: '300px', minHeight: '10rem', boxShadow: 'elevation.shadow.raised' };
const tintAttention = xcss({ ...tileBase, backgroundColor: 'color.background.accent.orange.subtlest' });
const tintInfo = xcss({ ...tileBase, backgroundColor: 'color.background.accent.blue.subtlest' });
const tintCalm = xcss({ ...tileBase, backgroundColor: 'color.background.accent.purple.subtlest' });
const flagBox = xcss({ backgroundColor: 'color.background.accent.blue.subtlest', padding: 'space.200', borderRadius: 'border.radius.200' });
const quoteBox = xcss({ backgroundColor: 'elevation.surface.sunken', padding: 'space.150', borderRadius: 'border.radius', width: '48%' });
const startCard = xcss({ ...edge, padding: 'space.300', backgroundColor: 'color.background.accent.blue.subtlest', borderColor: 'color.border.information', boxShadow: 'elevation.shadow.raised' });
// 2.9.1 (D-055): one card style for the content areas (checklist, cases, official sources). Tokens only, no custom colours.
const card = xcss({ ...edge, padding: 'space.300', backgroundColor: 'elevation.surface.raised', borderColor: 'color.border', boxShadow: 'elevation.shadow.raised' });
const SAMPLE_APPEARANCE = 'information'; // every SAMPLE DATA lozenge uses the same appearance
const clearCard = xcss({ ...edge, backgroundColor: 'elevation.surface.sunken', borderColor: 'color.border' });

const STATUS_TEXT = { not_started: 'Not started', collected: 'Collected', verified_by_counsellor: 'Verified by counsellor', re_verify: 'Check again' };
// Display-only plain wording for server-built labels (no logic change): "re-verify" becomes "check again", "superseded" becomes "replaced".
const plain = (text) => String(text).replace(/re-verify/gi, (m) => (m[0] === 'R' ? 'Check again' : 'check again')).replace(/superseded/gi, (m) => (m[0] === 'S' ? 'Replaced' : 'replaced'));
const STATUS_APPEARANCE = { not_started: 'default', collected: 'inprogress', verified_by_counsellor: 'success', re_verify: 'moved' };
const RESULT = { true: ['Needs counsellor review', 'removed'], unknown: ['Cannot tell yet', 'inprogress'], false: ['Not matched', 'default'] };
const STATUS_OPTIONS = ['not_started', 'collected', 'verified_by_counsellor'].map((v) => ({ label: STATUS_TEXT[v], value: v }));
const REVIEW_APPEARANCE = { open: 'removed', confirmed: 'success', dismissed: 'default', awaiting_info: 'inprogress', reopened: 'removed', superseded: 'removed' };
const DECISION_OPTIONS = [
  { label: 'Confirm: accept the review proposal', value: 'confirmed' },
  { label: 'Correct: the proposal needs correcting', value: 'corrected' },
  { label: 'Reject: dismiss the proposal', value: 'rejected' },
];
const REASON_OPTIONS = {
  corrected: [
    { label: 'A case fact was wrong (update it below)', value: 'fact_wrong' },
    { label: 'The rule change does not apply to this case', value: 'rule_not_applicable' },
    { label: 'More information is needed first', value: 'needs_more_info' },
  ],
  rejected: [
    { label: 'The rule change does not apply to this case', value: 'rule_not_applicable' },
    { label: 'Already handled', value: 'already_handled' },
    { label: 'Other (explain in the note)', value: 'other' },
  ],
};
const hours = (ms) => (ms === null || ms === undefined ? 'No decisions yet' : ms < 3600000 ? `${Math.max(1, Math.round(ms / 60000))} min` : `${(ms / 3600000).toFixed(1)} h`);
const day = (iso) => (iso ? String(iso).slice(0, 10) : 'date not recorded');
const utc = (iso) => (iso ? `${String(iso).slice(0, 16).replace('T', ' ')} UTC` : '-');

const ErrorMessage = ({ result }) =>
  result?.error ? (
    <SectionMessage appearance="error" title="Something went wrong">
      <Text>{result.error}</Text>
    </SectionMessage>
  ) : null;

// Metric tile with a tooltip that explains how the number is calculated (also readable by screen readers).
// Calm: every card has the same neutral look and structure. Only the "needs attention" number gets danger text and a small label.
// The explanation sits in a Tooltip on a focusable button, so keyboard users get it too.
const Metric = ({ value, label, explain, note, tint, alert = false, status = null }) => (
  <Box xcss={tint}>
    <Stack space="space.050">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Heading as="h3" size="xlarge" color={alert ? 'color.text.danger' : undefined}>{String(value)}</Heading>
        {status && <Lozenge appearance={alert ? 'danger' : 'default'}>{status}</Lozenge>}
      </Inline>
      <Text weight="bold">{label}</Text>
      <Text size="small" color="color.text.subtle">{note}</Text>
      <Inline>
        <Tooltip content={explain}>
          <Button appearance="subtle" spacing="compact">How is this counted?</Button>
        </Tooltip>
      </Inline>
    </Stack>
  </Box>
);
const METRIC_HELP = {
  needing: 'Cases with at least one rule change that still needs a counsellor decision (including decisions that need a new review) or a checklist item to check again.',
  reviewed: 'Rule changes from the official pages (read live, or from the labelled build-time capture when the live check is blocked) for which no flagged case still needs a decision.',
  median: 'Median time from the rule change being detected (or a decision being replaced) to the counsellor decision. Anonymous counts only.',
};
const RANK_HELP = 'Cases are ordered by: rule changes still needing a decision (including decisions that need a new review), then checklist items to check again, then soonest intake, then missing case facts.';

// ---------- student update (draft -> counsellor review -> Approve & publish) ----------
const COPILOT = { type: 'forge', agentName: 'ProofPass Copilot', agentKey: 'proofpass-copilot' };
const VARIANT_OPTIONS = [
  { name: 'variant', label: 'English', value: 'english' },
  { name: 'variant', label: 'Simple English', value: 'simple' },
];
const Lines = ({ text }) => (
  <Stack space="space.0">
    {String(text).split('\n').map((line, i) => <Text key={i}>{line || ' '}</Text>)}
  </Stack>
);

const StudentUpdate = ({ c, onReload, onNotice }) => {
  const [draft, setDraft] = useState(null);
  const [variant, setVariant] = useState('english');
  const [telugu, setTelugu] = useState('');
  const [showTelugu, setShowTelugu] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [sentKey, setSentKey] = useState(null);
  const [rovoNote, setRovoNote] = useState(null);
  const loadDraft = async () => setDraft(await invoke('draftStudentUpdate', { requestKey: c.requestKey }));
  // Tab panels mount when the case window opens, so rebuild the draft whenever the case's decisions, checklist or
  // published updates change: the counsellor must always see exactly the text that would be published.
  const draftInputs = [c.requestKey, ...c.receipts.map((r) => `${r.receiptId}:${r.status}`), ...c.checklist.map((i) => i.displayStatus), c.studentUpdates.length].join('|');
  useEffect(() => { setDraft(null); loadDraft(); }, [draftInputs]);

  if (draft === null) return <Spinner label="Building the draft from the case's confirmed decisions" />;
  if (draft.error || draft.refused) return <ErrorMessage result={draft.error ? draft : { error: draft.reason ?? 'Not allowed.' }} />;
  const current = variant === 'simple' ? draft.simple : draft.english;
  const versionName = variant === 'simple' ? 'Simple English' : 'English';
  const withTelugu = Boolean(telugu.trim()) && variant === 'english';
  // The same text cannot be published twice by accident: after a publish the button stays off until the text changes
  // (the server is idempotent as well and answers "already published").
  const thisKey = `${variant}|${withTelugu}|${current.text}`;
  const alreadySent = sentKey === thisKey || result?.alreadyPublished === true;

  const openTranslation = async () => {
    setRovoNote(null);
    try {
      if (!(await rovo.isEnabled())) { setRovoNote('Rovo is not enabled on this site. Paste a translation you prepared yourself, or publish the English text only.'); return; }
      await rovo.open({ ...COPILOT, prompt: draft.translatePrompt });
      setRovoNote('ProofPass Copilot opened with the translation request. Review its answer, then paste it below.');
    } catch {
      setRovoNote('Rovo chat could not be opened here. Paste a translation you prepared yourself, or publish the English text only.');
    }
  };
  const publish = async () => {
    if (busy) return;
    setBusy(true);
    const r = await invoke('publishStudentUpdate', {
      requestKey: c.requestKey,
      variant,
      confirm: true,
      ...(telugu.trim() && variant === 'english' ? { translation: { text: telugu, reviewed } } : {}),
    });
    setResult(r);
    setConfirming(false);
    setBusy(false);
    if (r?.published) { onNotice(`Published on ${day(r.updates[0]?.publishedAt)}. The student sees it in the portal panel for ${c.requestKey}.`); setSentKey(thisKey); setTelugu(''); setReviewed(false); setShowTelugu(false); await onReload(); await loadDraft(); }
  };
  const teluguBlocked = withTelugu && !reviewed;
  const publishedDay = result?.published ? day(result.updates[0]?.publishedAt) : null;

  return (
    <Stack space="space.250">
      <Text>Nothing reaches the student until you approve it in step 3. The text is built from the pack template, this case's confirmed decisions, its checklist and the official sources.</Text>
      {draft.preparedByAgent && <Text size="small" color="color.text.subtle">{`A draft was prepared with ProofPass Copilot on ${draft.preparedByAgent.preparedOn}. Nothing has been sent. Review the text below before you publish it.`}</Text>}

      <Stack space="space.100">
        <Heading as="h4" size="small">Step 1 of 3: choose the version</Heading>
        <Label labelFor="variant">Version for the student</Label>
        <RadioGroup name="variant" options={VARIANT_OPTIONS} value={variant} onChange={(e) => { setVariant(e.target.value); setConfirming(false); }} />
      </Stack>

      <Stack space="space.100">
        <Heading as="h4" size="small">Step 2 of 3: preview what the student will see</Heading>
        <Box xcss={tile}>
          <Stack space="space.100">
            <Strong>{current.title}</Strong>
            <Text size="small" color="color.text.subtle">{`Not shown to the student: the draft label "${current.label}". The student sees the title and text below${c.sampleData ? ', with a SAMPLE DATA label' : ''}.`}</Text>
            <Lines text={current.text} />
          </Stack>
        </Box>
        {variant === 'english' && (
          <Stack space="space.100">
            <Inline space="space.100" alignBlock="center" shouldWrap>
              <Button appearance="subtle" onClick={() => setShowTelugu(!showTelugu)}>{showTelugu ? 'Hide the Telugu version' : 'Add a reviewed Telugu version (optional)'}</Button>
              {!showTelugu && withTelugu && <Text>A Telugu version is included.</Text>}
            </Inline>
            {showTelugu && (
              <Stack space="space.100">
                <Inline space="space.100" alignBlock="center" shouldWrap>
                  <Button onClick={openTranslation}>Translate with ProofPass Copilot</Button>
                  {rovoNote && <Text>{rovoNote}</Text>}
                </Inline>
                <Label labelFor={`te-${c.requestKey}`}>AI-assisted translation, reviewed by counsellor</Label>
                <TextArea key={`te-${c.requestKey}-${c.studentUpdates.length}`} id={`te-${c.requestKey}`} maxLength={4000} onChange={(e) => setTelugu(e.target.value)} placeholder="Paste the translation here after reviewing it against the English text." />
                <Checkbox value="reviewed" label="I reviewed this translation against the English text" isChecked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />
              </Stack>
            )}
          </Stack>
        )}
      </Stack>

      <Stack space="space.100">
        <Heading as="h4" size="small">Step 3 of 3: approve and publish</Heading>
        {result?.published && (
          <SectionMessage appearance="success" title={`Published on ${publishedDay}`}>
            <Text>{`${result.updates.map((u) => u.title).join(' + ')} is now in the student's portal panel for ${c.requestKey}. ProofPass sends no email; the student sees it when they open the request in the portal.`}</Text>
          </SectionMessage>
        )}
        {result?.alreadyPublished && <SectionMessage appearance="information" title="Already published"><Text>This exact text is already in the student's portal. Nothing new was sent.</Text></SectionMessage>}
        <ErrorMessage result={result} />
        {!confirming ? (
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Button appearance="primary" onClick={() => setConfirming(true)} isDisabled={busy || teluguBlocked || alreadySent}>Approve and publish to student</Button>
            {alreadySent && <Lozenge appearance="success">Published</Lozenge>}
            {teluguBlocked && <Text>Tick the review box to publish the translation.</Text>}
            {alreadySent && <Text>This text is already published. Change the version or the case to publish something new.</Text>}
          </Inline>
        ) : (
          <SectionMessage appearance="warning" title="Publish this update to the student?">
            <Stack space="space.100">
              <Text>{`Who sees it: the requester of ${c.requestKey} and anyone added as a participant on that request, in the ProofPass panel of the customer portal. It shows the ${versionName} text above${withTelugu ? ' and the reviewed Telugu translation' : ''}, the official source links, and the line "This is an update from your counsellor, not a visa decision."`}</Text>
              <Text>By publishing you confirm you have reviewed and approved this text. It cannot be unpublished: ProofPass has no unpublish. If something is wrong, publish a corrected update; the newest update is shown first.</Text>
              <Inline space="space.100">
                <Button appearance="primary" onClick={publish} isDisabled={busy}>Yes, publish to the student</Button>
                <Button appearance="subtle" onClick={() => setConfirming(false)}>Cancel, do not publish</Button>
              </Inline>
            </Stack>
          </SectionMessage>
        )}
        {busy && <Spinner label="Publishing" />}
      </Stack>

      <Stack space="space.100">
        <Heading as="h4" size="small">{`Already published to the student (${c.studentUpdates.length})`}</Heading>
        {c.studentUpdates.length === 0 ? (
          <Text>Nothing has been published to the student for this request yet.</Text>
        ) : (
          c.studentUpdates.map((u) => (
            <Text key={u.updateId}>{`${day(u.publishedAt)} · ${u.title}${u.aiAssisted ? ' · AI-assisted translation, reviewed by counsellor' : ''}`}</Text>
          ))
        )}
      </Stack>
    </Stack>
  );
};

// D-031: Jira admins (global ADMINISTER) can clear the SAMPLE (demo) review metrics. Typed confirmation; checked again on the server.
// Uncontrolled inputs: a controlled value round-trips through the UI Kit bridge and drops fast keystrokes.
const RESET_WORDS = 'RESET DEMO METRICS';
const ResetMetrics = ({ onDone }) => {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const r = await invoke('resetDemoMetrics', { confirm: typed });
    setResult(r);
    setBusy(false);
    if (r?.reset) { setOpen(false); setTyped(''); await onDone(); }
  };
  return (
    <Stack space="space.100">
      <Inline><Button appearance="subtle" onClick={() => { setResult(null); setOpen(true); }}>Reset demo metrics (Jira admin)</Button></Inline>
      {result?.reset && <SectionMessage appearance="success"><Text>{`Demo metrics reset (${result.removed} SAMPLE record(s) removed). Real metrics were not touched.`}</Text></SectionMessage>}
      <ModalTransition>
        {open && (
          <Modal onClose={() => setOpen(false)}>
            <ModalHeader><ModalTitle>Reset demo metrics?</ModalTitle></ModalHeader>
            <ModalBody>
              <Stack space="space.150">
                <Text>This clears the anonymous review counts and review times recorded for SAMPLE DATA cases. Receipts, tasks and real (non-sample) metrics are not changed. Only Jira admins can do this.</Text>
                <Label labelFor="reset-confirm">{`Type ${RESET_WORDS} to confirm`}</Label>
                <Textfield id="reset-confirm" onChange={(e) => setTyped(e.target.value)} />
                <ErrorMessage result={result} />
              </Stack>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setOpen(false)}>Cancel</Button>
              <Button appearance="danger" onClick={run} isDisabled={busy || typed !== RESET_WORDS}>Reset demo metrics</Button>
            </ModalFooter>
          </Modal>
        )}
      </ModalTransition>
    </Stack>
  );
};

// Colour only what needs action (unreviewed or replaced decisions, counsellor confirmation); every other fact stays neutral.
const ACTION_KINDS = ['affected', 'superseded', 'confirm', 'deadline'];
const Chips = ({ chips, hide = [] }) => chips.filter((c) => !hide.includes(c.kind)).length === 0 ? <Text color="color.text.subtle">Nothing flagged</Text> : (
  <Inline space="space.050" shouldWrap>
    {chips.filter((c) => !hide.includes(c.kind)).map((c) => (
      <Lozenge key={c.kind + c.text} appearance={ACTION_KINDS.includes(c.kind) ? c.appearance : 'default'} maxWidth={360}>
        {plain(c.text)}
      </Lozenge>
    ))}
  </Inline>
);

const caseHead = {
  cells: [
    { key: 'rank', content: 'Priority' },
    { key: 'key', content: 'Case' },
    { key: 'intake', content: 'Intake' },
    { key: 'why', content: 'Why ranked' },
    { key: 'actions', content: 'Open' },
  ],
};

const sourceHead = {
  cells: [
    { key: 'source', content: 'Official source' },
    { key: 'status', content: 'Status' },
    { key: 'confirmed', content: 'Status details' },
    { key: 'cooldown', content: 'Next check allowed' },
  ],
};

const checklistHead = {
  cells: [
    { key: 'item', content: 'Evidence item' },
    { key: 'status', content: 'Status' },
    { key: 'source', content: 'Official wording' },
    { key: 'set', content: 'Set status' },
  ],
};

// ---------- case modal ----------
const Evidence = ({ impact }) => (
  <Inline space="space.200" alignBlock="start" shouldWrap>
    <Box xcss={quoteBox}>
      <Stack space="space.050">
        <Lozenge appearance="default" maxWidth={320}>{`${impact.evidence.archived.label} (archived ${day(impact.evidence.archived.archivedAt)})`}</Lozenge>
        <Text>“{impact.evidence.archived.quote}”</Text>
        <Link href={impact.evidence.archived.url} openNewTab>
          Open archived page
        </Link>
      </Stack>
    </Box>
    <Box xcss={quoteBox}>
      <Stack space="space.050">
        <Lozenge appearance="new" maxWidth={320}>{`${impact.evidence.live.label} (from ${impact.evidence.live.effectiveFrom ?? 'date not stated'})`}</Lozenge>
        <Text>“{impact.evidence.live.quote}”</Text>
        <Link href={impact.evidence.live.url} openNewTab>
          Open official page
        </Link>
      </Stack>
    </Box>
  </Inline>
);

// Official wording is collapsed by default; the verbatim quotes, links and dates are unchanged.
const Wording = ({ impact }) => {
  const [show, setShow] = useState(false);
  return (
    <Stack space="space.100">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Button appearance="subtle" spacing="compact" onClick={() => setShow(!show)}>{`${show ? 'Hide' : 'Show'} official wording: ${impact.ruleTitle}`}</Button>
        <Text size="small" color="color.text.subtle">{impact.change.verification ?? `Official source last confirmed ${day(impact.change.lastConfirmedAt)}`}</Text>
      </Inline>
      {show && <Evidence impact={impact} />}
    </Stack>
  );
};

// Universities (D-056): one calm line and the official admissions links. Links only; nothing is scored or ranked.
const UniversitiesNote = ({ c }) => {
  if (!c.universitiesLine) return null;
  return (
    <Stack space="space.050">
      <Text>{c.universitiesLine}</Text>
      <Inline space="space.200" shouldWrap>
        {c.universities.map((u) => (
          <Link key={u.id} href={u.url} openNewTab>{`Open official page: ${u.name}`}</Link>
        ))}
      </Inline>
    </Stack>
  );
};

// Plain-words summary built only from the engine output already on the case (no new logic).
const FlagSummary = ({ c }) => {
  const toDecide = c.impacts.filter((i) => i.review.canDecide);
  const toCheck = c.checklist.filter((i) => i.displayStatus === 're_verify');
  const missing = [...new Set(c.impacts.flatMap((i) => i.missingFacts))];
  const missingChip = c.chips.find((k) => k.kind === 'missing');
  const lines = [];
  if (toDecide.length) lines.push(`${toDecide.length} official rule change${toDecide.length === 1 ? ' matches' : 's match'} this case's recorded facts and still need${toDecide.length === 1 ? 's' : ''} your decision: ${toDecide.map((i) => i.ruleTitle).join('; ')}.`);
  if (toCheck.length) lines.push(`${toCheck.length} checklist item${toCheck.length === 1 ? '' : 's'} to check again, because an official source changed after you verified ${toCheck.length === 1 ? 'it' : 'them'}: ${toCheck.map((i) => i.title).join('; ')}.`);
  if (missing.length) lines.push(`Missing case facts: ${missing.join(', ')}.`);
  else if (missingChip) lines.push(`${plain(missingChip.text)}.`);
  const next = toDecide.length ? 'Next: open the Rule changes tab and record a decision for each one.'
    : toCheck.length ? 'Next: open the Checklist tab and check those items again.'
    : missing.length || missingChip ? 'Next: add the missing facts in the Case facts tab.'
    : 'Nothing needs your decision right now. Open the Student update tab if you want to tell the student.';
  return (
    <Box xcss={flagBox}>
      <Stack space="space.100">
        <Heading as="h4" size="small">Why this case is flagged</Heading>
        {lines.map((l) => <Text key={l}>{l}</Text>)}
        <UniversitiesNote c={c} />
        <Text weight="bold">{next}</Text>
      </Stack>
    </Box>
  );
};

const decisionMessage = (r) => {
  if (r.alreadyDecided) return `Already ${r.receipt.decision}. Nothing new was created${r.taskKey ? `; the follow-up task stays ${r.taskKey}` : ''}.`;
  const what = { confirmed: 'Confirmed', corrected: 'Correction recorded', rejected: 'Rejected' }[r.receipt.decision];
  return `${what}. Decision Receipt ${r.receipt.receiptId} saved and added as an internal note (not visible to the student)${r.taskKey ? `. Follow-up task ${r.taskKey}${r.taskCreated ? ' created' : ' already existed'}` : ''}.${r.warning ? ` ${r.warning}` : ''}`;
};

const ReviewPanel = ({ c, i, schema, onDecide, saving }) => {
  const [decision, setDecision] = useState(null);
  const [reason, setReason] = useState(null);
  const [note, setNote] = useState('');
  const [facts, setFacts] = useState(() => Object.fromEntries(i.ruleFacts.map((f) => [f, c.facts[f]])));
  const r = i.review;
  const id = `${c.requestKey}-${i.ruleId}`;
  const factWrong = decision === 'corrected' && reason === 'fact_wrong';
  const ready = decision === 'confirmed' || (decision && reason && (reason !== 'other' || note.trim()));
  const submit = () => {
    const payload = { requestKey: c.requestKey, changeId: i.change.changeId, decision, reasonCode: decision === 'confirmed' ? null : reason, note: note.trim() || null };
    if (factWrong) payload.facts = facts;
    onDecide(payload);
  };
  return (
    <Stack space="space.100">
      <Inline space="space.100" shouldWrap alignBlock="center">
        <Lozenge appearance={REVIEW_APPEARANCE[r.state]} maxWidth={360}>{plain(r.stateText)}</Lozenge>
        {r.followUpTask && <Link href={`/browse/${r.followUpTask}`} openNewTab>{`Follow-up task ${r.followUpTask}`}</Link>}
      </Inline>
      {r.supersededReason && (
        <SectionMessage appearance="warning" title="Decision replaced: needs a new review">
          <Text>{plain(r.supersededReason)}</Text>
        </SectionMessage>
      )}
      {r.state === 'confirmed' && (
        <Inline>
          <Button isDisabled={saving} onClick={() => onDecide({ requestKey: c.requestKey, changeId: i.change.changeId, decision: 'confirmed', reasonCode: null, note: null })}>
            Confirm again
          </Button>
        </Inline>
      )}
      {r.canDecide && (
        <Stack space="space.100">
          <Text>Nothing is sent to the student. A follow-up Jira task is created only when you confirm.</Text>
          <Label labelFor={`decision-${id}`}>Your decision</Label>
          <Select inputId={`decision-${id}`} options={DECISION_OPTIONS} value={DECISION_OPTIONS.find((o) => o.value === decision) ?? null} onChange={(o) => { setDecision(o?.value ?? null); setReason(null); }} />
          {decision && decision !== 'confirmed' && (
            <Stack space="space.050">
              <Label labelFor={`reason-${id}`}>Reason (required)</Label>
              <Select inputId={`reason-${id}`} options={REASON_OPTIONS[decision]} value={REASON_OPTIONS[decision].find((o) => o.value === reason) ?? null} onChange={(o) => setReason(o?.value ?? null)} />
            </Stack>
          )}
          {factWrong &&
            schema.filter((f) => i.ruleFacts.includes(f.name)).map((f) => (
              <Stack key={f.name} space="space.050">
                <Label labelFor={`fix-${id}-${f.name}`}>{`Corrected: ${f.label}`}</Label>
                <Select inputId={`fix-${id}-${f.name}`} options={factOptions(f)} value={toOption(f, facts[f.name])} onChange={(o) => o && setFacts({ ...facts, [f.name]: fromOption(f, o.value) })} />
              </Stack>
            ))}
          {decision && (
            <Stack space="space.050">
              <Label labelFor={`note-${id}`}>{reason === 'other' ? 'Note (required, max 280 characters, no personal data)' : 'Note (optional, max 280 characters, no personal data)'}</Label>
              <TextArea id={`note-${id}`} value={note} maxLength={280} onChange={(e) => setNote(e.target.value)} />
            </Stack>
          )}
          <Inline>
            <Button appearance="primary" isDisabled={saving || !ready} onClick={submit}>
              {decision === 'confirmed' ? 'Confirm' : decision === 'corrected' ? 'Record correction' : decision === 'rejected' ? 'Reject' : 'Choose a decision'}
            </Button>
          </Inline>
        </Stack>
      )}
    </Stack>
  );
};

const Receipts = ({ c }) => {
  if (c.receiptsStatus !== 'ok') {
    return (
      <SectionMessage appearance="error">
        <Text>The stored receipts on this request are not valid. ProofPass will not change them.</Text>
      </SectionMessage>
    );
  }
  if (c.receipts.length === 0) return <EmptyState header="No decisions yet" description="Each Confirm, Correct or Reject creates a Decision Receipt here and an internal note on the request." />;
  return (
    <Stack space="space.300">
      <Text>Decision Receipts are stored on the request and added as internal notes. Nothing here is visible to the student.</Text>
      {c.receipts.map((r) => (
        <Stack key={r.receiptId} space="space.075">
          <Inline space="space.100" shouldWrap alignBlock="center">
            <Strong>{r.decisionText}</Strong>
            <Lozenge appearance={r.status === 'current' ? 'success' : 'removed'}>{r.status === 'current' ? 'Current' : 'Replaced: needs a new review'}</Lozenge>
            {r.label && <Lozenge appearance="new">{r.label}</Lozenge>}
          </Inline>
          <Text>{`${r.ruleTitle} · official version ${r.ruleVersion} · decided ${utc(r.decidedAt)} · engine ${r.engineVersion} · ${r.receiptId}`}</Text>
          {r.supersededReason && <Text>{`Why replaced: ${plain(r.supersededReason)}`}</Text>}
          {r.reasonText && <Text>{`Reason: ${r.reasonText}`}</Text>}
          {r.reEvaluation && <Text>{`Engine re-check after the correction: ${r.reEvaluation.before} → ${r.reEvaluation.after}`}</Text>}
          {r.note && <Text>{`Note: ${r.note}`}</Text>}
          {r.matchedConditions.length > 0 && <Text>{`Matched case facts: ${r.matchedConditions.join('; ')}`}</Text>}
          <Inline space="space.200" shouldWrap>
            {r.evidence.map((e) => (
              <Link key={e.label} href={e.url} openNewTab>
                {`${e.label} (${e.lastConfirmedAt ? `last confirmed ${utc(e.lastConfirmedAt)}` : e.label === 'OFFICIAL SOURCE' ? 'build-time capture' : `archived ${day(e.archivedAt)}`}, quote ${e.quoteHash.slice(0, 12)})`}
              </Link>
            ))}
            {r.followUpTask && <Link href={`/browse/${r.followUpTask}`} openNewTab>{`Follow-up task ${r.followUpTask}`}</Link>}
          </Inline>
        </Stack>
      ))}
    </Stack>
  );
};

const Impacts = ({ c, schema, onDecide, saving }) => {
  if (c.impacts.length === 0) {
    return <EmptyState header="No rule change matched" description="No confirmed rule change matches the recorded case facts." />;
  }
  return (
    <Stack space="space.300">
      <UniversitiesNote c={c} />
      {c.impacts.map((i) => {
        const [text, appearance] = RESULT[String(i.matched)];
        return (
          <Stack key={i.ruleId} space="space.100">
            <Heading size="small">{i.ruleTitle}</Heading>
            <Inline space="space.100" shouldWrap>
              <Lozenge appearance={appearance}>{text}</Lozenge>
              {i.needsCounsellorConfirmation && <Lozenge appearance="new">Needs counsellor confirmation</Lozenge>}
              <Lozenge appearance="default" maxWidth={320}>{`Rule change from ${i.change.effectiveFrom} · official version ${i.change.ruleVersion}`}</Lozenge>
            </Inline>
            {i.matchedConditions.length > 0 && (
              <Text>
                <Strong>Why:</Strong> {i.matchedConditions.join(' and ')}
              </Text>
            )}
            {i.missingFacts.length > 0 && (
              <Text>
                <Strong>Missing case facts:</Strong> {i.missingFacts.join(', ')}. Record them in Case facts.
              </Text>
            )}
            {i.needsCounsellorConfirmation && i.confirmationReason && (
              <Text>
                <Strong>Why confirmation is needed:</Strong> {i.confirmationReason}
              </Text>
            )}
            {i.reviewInstruction && (
              <Text>
                <Strong>What to check:</Strong> {i.reviewInstruction}
              </Text>
            )}
            {i.change.liveWordingMissing && (
              <SectionMessage appearance="warning">
                <Text>The official wording was not found at the last successful check. The last confirmed result is shown.</Text>
              </SectionMessage>
            )}
            <Wording impact={i} />
            {i.matched === true && <ReviewPanel c={c} i={i} schema={schema} onDecide={onDecide} saving={saving} />}
          </Stack>
        );
      })}
    </Stack>
  );
};

const Checklist = ({ c, onSave, saving }) => {
  const rows = c.checklist.map((i) => ({
    key: i.itemId,
    cells: [
      {
        key: 'item',
        content: (
          <Stack space="space.050">
            <Text>
              <Strong>{i.title}</Strong>
            </Text>
            {i.guidance && <Text>{i.guidance}</Text>}
          </Stack>
        ),
      },
      {
        key: 'status',
        content: (
          <Stack space="space.050">
            <Lozenge appearance={STATUS_APPEARANCE[i.displayStatus]}>{STATUS_TEXT[i.displayStatus]}</Lozenge>
            {i.verifiedAt && <Text>{`Verified ${day(i.verifiedAt)}`}</Text>}
            {i.reVerifyReason && <Text>{plain(i.reVerifyReason)}</Text>}
          </Stack>
        ),
      },
      {
        key: 'source',
        content: (
          <Stack space="space.050">
            <Text>“{i.evidence.quote}”</Text>
            <Link href={i.evidence.url} openNewTab>
              {`${i.evidence.label} (${i.sourceId})`}
            </Link>
          </Stack>
        ),
      },
      {
        key: 'set',
        content: (
          <Stack space="space.050">
            <Label labelFor={`status-${i.itemId}`}>{`Status for ${i.title}`}</Label>
            <Select
              inputId={`status-${i.itemId}`}
              options={STATUS_OPTIONS}
              value={STATUS_OPTIONS.find((o) => o.value === i.status)}
              isDisabled={saving || c.factsStatus !== 'ok'}
              onChange={(o) => o && onSave(i.itemId, o.value)}
            />
          </Stack>
        ),
      },
    ],
  }));
  return (
    <Stack space="space.150">
      <Text>
        Status only. ProofPass stores no files and no document contents; any file stays as a Jira attachment on the request. A verified item turns
        to Check again when its official source changes after the verified date.
      </Text>
      {c.factsStatus !== 'ok' && (
        <SectionMessage appearance="information">
          <Text>Save the case facts first; the checklist is stored with them.</Text>
        </SectionMessage>
      )}
      <DynamicTable label={`Evidence checklist for ${c.requestKey}`} head={checklistHead} rows={rows} emptyView={<Text>This pack has no checklist items.</Text>} />
    </Stack>
  );
};

const factOptions = (f) => {
  if (f.type === 'boolean') return [{ label: 'Yes', value: 'true' }, { label: 'No', value: 'false' }, { label: 'Not recorded yet', value: 'null' }];
  return f.values.map((v) => ({ label: f.valueLabels?.[v] ?? v, value: v }));
};
const toOption = (f, v) => factOptions(f).find((o) => o.value === (f.type === 'boolean' ? String(v) : v));
const fromOption = (f, value) => (f.type === 'boolean' ? (value === 'null' ? null : value === 'true') : value);

const FactsForm = ({ c, schema, universities, statuses, onSave, saving }) => {
  const [draft, setDraft] = useState(() => {
    const d = {};
    for (const f of schema) d[f.name] = c.facts[f.name] ?? (f.type === 'enum' ? 'unknown' : null);
    return d;
  });
  const [monthError, setMonthError] = useState(false);
  // Universities are sent only after the counsellor touched them, so saving other facts never rewrites them.
  const [unis, setUnis] = useState(() => (c.universities ?? []).map((u) => ({ id: u.id, status: u.status })));
  const [unisTouched, setUnisTouched] = useState(false);
  const toggleUni = (id, on) => { setUnisTouched(true); setUnis(on ? [...unis, { id, status: 'considering' }] : unis.filter((u) => u.id !== id)); };
  const setUniStatus = (id, status) => { setUnisTouched(true); setUnis(unis.map((u) => (u.id === id ? { ...u, status } : u))); };
  const save = () => {
    const month = draft.intakeMonth;
    if (month !== null && month !== '' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) { setMonthError(true); return; }
    setMonthError(false);
    const facts = {};
    for (const f of schema) facts[f.name] = f.type === 'month' ? (draft[f.name] ? draft[f.name] : null) : draft[f.name];
    if (unisTouched) facts.universities = unis;
    onSave(facts);
  };
  return (
    <Stack space="space.150">
      <Text>Enum values only. No names, documents, figures or identity data are collected.</Text>
      {schema.map((f) => (
        <Stack key={f.name} space="space.050">
          <Label labelFor={`fact-${f.name}`}>{f.label}</Label>
          {f.type === 'month' ? (
            <Textfield
              id={`fact-${f.name}`}
              placeholder="YYYY-MM (leave empty if not known)"
              value={draft[f.name] ?? ''}
              isInvalid={monthError}
              onChange={(e) => setDraft({ ...draft, [f.name]: e.target.value })}
            />
          ) : (
            <Select inputId={`fact-${f.name}`} options={factOptions(f)} value={toOption(f, draft[f.name])} onChange={(o) => o && setDraft({ ...draft, [f.name]: fromOption(f, o.value) })} />
          )}
        </Stack>
      ))}
      {universities?.length > 0 && (
        <Stack space="space.075">
          <Heading as="h4" size="small">Universities</Heading>
          <Text>Record the Group of Eight universities this student is considering or has applied to. ProofPass only shows them with a link to each official admissions page.</Text>
          {universities.map((u) => {
            const chosen = unis.find((x) => x.id === u.id);
            return (
              <Inline key={u.id} space="space.200" alignBlock="center" shouldWrap>
                <Checkbox value={u.id} label={u.name} isChecked={Boolean(chosen)} onChange={(e) => toggleUni(u.id, e.target.checked)} />
                {chosen && (
                  <Select
                    inputId={`uni-status-${u.id}`}
                    options={statuses.map((s) => ({ label: s === 'applied' ? 'Applied' : 'Considering', value: s }))}
                    value={{ label: chosen.status === 'applied' ? 'Applied' : 'Considering', value: chosen.status }}
                    onChange={(o) => o && setUniStatus(u.id, o.value)}
                  />
                )}
              </Inline>
            );
          })}
        </Stack>
      )}
      {monthError && (
        <SectionMessage appearance="error">
          <Text>Planned intake month must be YYYY-MM, or empty.</Text>
        </SectionMessage>
      )}
      <Button appearance="primary" onClick={save} isDisabled={saving}>
        Save case facts
      </Button>
    </Stack>
  );
};

const TAB_UPDATE = 4;
const CaseModal = ({ c, desk, onClose, onReload }) => {
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const [tab, setTab] = useState(0);
  const run = async (name, payload, okText, next = null) => {
    if (saving) return; // one request at a time (double-click guard; the server is idempotent as well)
    setSaving(true);
    const r = await invoke(name, payload);
    setResult(r?.error || r?.refused ? r : { ok: typeof okText === 'function' ? okText(r) : okText, next });
    if (!r?.error && !r?.refused) await onReload();
    setSaving(false);
  };
  return (
    <Modal onClose={onClose} width="x-large">
      <ModalHeader>
        <Stack space="space.100">
          <ModalTitle>{`Review ${c.requestKey} · priority ${c.rank}`}</ModalTitle>
          {/* The result of the last action sits in the fixed header, so it is visible without scrolling. */}
          {saving && <Spinner label="Saving" />}
          {!saving && result?.ok && (
            <SectionMessage appearance="success" title="Saved">
              <Stack space="space.100">
                <Text>{result.ok}</Text>
                {result.next === 'update' && (
                  <Inline space="space.100" alignBlock="center" shouldWrap>
                    <Text weight="bold">Next: open the Student update tab to tell the student.</Text>
                    <Button onClick={() => { setResult(null); setTab(TAB_UPDATE); }}>Go to Student update</Button>
                  </Inline>
                )}
              </Stack>
            </SectionMessage>
          )}
          {!saving && <ErrorMessage result={result} />}
        </Stack>
      </ModalHeader>
      <ModalBody>
        <Stack space="space.200">
          <Inline space="space.100" shouldWrap>
            {c.sampleData && <Lozenge appearance="default">SAMPLE DATA</Lozenge>}
            <Chips chips={c.chips} />
          </Inline>
          <FlagSummary c={c} />
          <Tabs id={`case-${c.requestKey}`} selected={tab} onChange={(i) => { setTab(i); setResult(null); }}>
            <TabList>
              <Tab>{`Rule changes (${c.impacts.length})`}</Tab>
              <Tab>{`Checklist (${c.checklist.filter((i) => i.displayStatus === 're_verify').length} to check)`}</Tab>
              <Tab>Case facts</Tab>
              <Tab>{`Decisions (${c.receipts.length})`}</Tab>
              <Tab>{`Student update (${c.studentUpdates.length} sent)`}</Tab>
            </TabList>
            <TabPanel>
              <Box paddingBlock="space.200">
                <Impacts c={c} schema={desk.factSchema} saving={saving} onDecide={(payload) => run('decideImpact', payload, decisionMessage, 'update')} />
              </Box>
            </TabPanel>
            <TabPanel>
              <Box paddingBlock="space.200">
                <Checklist c={c} saving={saving} onSave={(itemId, status) => run('saveChecklistItem', { requestKey: c.requestKey, itemId, status }, 'Checklist status saved. Next: check the other items, or open the Student update tab.')} />
              </Box>
            </TabPanel>
            <TabPanel>
              <Box paddingBlock="space.200">
                <FactsForm c={c} schema={desk.factSchema} universities={desk.universityOptions} statuses={desk.universityStatuses} saving={saving} onSave={(facts) => run('saveCaseFacts', { requestKey: c.requestKey, facts }, 'Case facts saved and the impact recalculated. Next: open the Rule changes tab.')} />
              </Box>
            </TabPanel>
            <TabPanel>
              <Box paddingBlock="space.200">
                <Receipts c={c} />
              </Box>
            </TabPanel>
            <TabPanel>
              <Box paddingBlock="space.200">
                <StudentUpdate c={c} onReload={onReload} onNotice={(ok) => setResult({ ok, next: null })} />
              </Box>
            </TabPanel>
          </Tabs>
        </Stack>
      </ModalBody>
      <ModalFooter>
        <Link href={`/browse/${c.requestKey}`} openNewTab>{`Open ${c.requestKey} in Jira (new tab)`}</Link>
        <Button onClick={onClose}>Back to Today's Desk</Button>
      </ModalFooter>
    </Modal>
  );
};

// ---------- first-run sample cases (P360-57, D-046) ----------
// Creates at most 3 fictional SAMPLE DATA cases in this project (existing permissions only). Safe to click twice; removable.
const SampleCases = ({ desk, onDone }) => {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const count = desk.sampleCases?.count ?? 0;
  const run = async (name) => {
    setBusy(true);
    const r = await invoke(name);
    setResult(r);
    setBusy(false);
    await onDone();
  };
  return (
    <Stack space="space.100">
      {count === 0 && desk.cases.length === 0 && (
        <SectionMessage appearance="information" title="No cases yet. Try ProofPass with sample cases">
          <Stack space="space.100">
            <Text>This creates 3 fictional requests in this project, each labelled SAMPLE DATA, with case facts filled in. They contain no personal data. You can remove them again at any time.</Text>
            <Inline><Button appearance="primary" isDisabled={busy} onClick={() => run('loadSampleCases')}>Load sample cases</Button></Inline>
          </Stack>
        </SectionMessage>
      )}
      {count > 0 && (
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Text>{`${count} sample case${count === 1 ? '' : 's'} (SAMPLE DATA) in this project.`}</Text>
          {confirmRemove ? (
            <Inline space="space.100" alignBlock="center" shouldWrap>
              <Text>{`Delete these ${count} sample case${count === 1 ? '' : 's'} permanently?`}</Text>
              <Button appearance="danger" isDisabled={busy} onClick={() => { setConfirmRemove(false); run('removeSampleCases'); }}>Yes, delete them</Button>
              <Button appearance="subtle" onClick={() => setConfirmRemove(false)}>Cancel</Button>
            </Inline>
          ) : (
            <Button appearance="subtle" isDisabled={busy} onClick={() => setConfirmRemove(true)}>Remove sample cases</Button>
          )}
        </Inline>
      )}
      <ErrorMessage result={result?.ok === false ? result : null} />
      {result?.ok && result.message && <SectionMessage appearance="success"><Text>{result.message}</Text></SectionMessage>}
    </Stack>
  );
};

// ---------- first-run guard (P360-54) ----------
// One friendly message when the ADV or PPW project is missing. Text comes from the server; no case data.
const SetupMessage = ({ setup }) => (
  <SectionMessage appearance={setup.blocking ? 'information' : 'warning'} title={setup.title}>
    <Stack space="space.100">
      <Text>{setup.message}</Text>
      <Text><Strong>To prepare this site:</Strong></Text>
      {setup.steps.map((step, i) => (
        <Text key={step}>{`${i + 1}. ${step}`}</Text>
      ))}
    </Stack>
  </SectionMessage>
);

// ---------- ProofPass Setup (Phase 1, D-049) ----------
// Admin-only form. The server decides who is an admin (getSetup / saveSetup); this UI only shows what the server allows.
// Business name and project keys only: no personal data is collected here.
const projectOption = (p) => ({ label: `${p.name} (${p.key})`, value: p.key });
const SetupForm = ({ setup, onSaved, onCancel }) => {
  const projects = setup.projects ?? [];
  const caseOptions = projects.filter((p) => p.type === 'service_desk').map(projectOption);
  const initialCase = setup.saved ? setup.config.caseProjectKey : (caseOptions.find((o) => o.value === setup.openedFrom) ?? caseOptions.find((o) => o.value === setup.config.caseProjectKey))?.value ?? null;
  const [name, setName] = useState(setup.saved ? setup.config.consultancyName : '');
  const [caseKey, setCaseKey] = useState(initialCase);
  const [taskKey, setTaskKey] = useState(projects.some((p) => p.key === setup.config.taskProjectKey) ? setup.config.taskProjectKey : null);
  const [country, setCountry] = useState(setup.config.country);
  const [signOff, setSignOff] = useState(setup.config.signOff ?? '');
  const [greeting, setGreeting] = useState(setup.config.greetingStyle ?? 'default');
  const [alertDays, setAlertDays] = useState((setup.config.alertDays ?? [14, 7, 3]).join(', '));
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const taskOptions = projects.filter((p) => p.key !== caseKey).map(projectOption);
  const countryOptions = setup.countries.map((c) => ({ label: c.label, value: c.id }));
  const greetingOptions = (setup.greetings ?? []).map((g) => ({ label: g.label, value: g.id }));
  const save = async () => {
    setBusy(true);
    const r = await invoke('saveSetup', { consultancyName: name, caseProjectKey: caseKey, taskProjectKey: taskKey, country, signOff, greetingStyle: greeting, alertDays });
    setBusy(false);
    setResult(r);
    if (r?.ok) onSaved(r);
  };
  return (
    <Stack space="space.150">
      <Heading as="h3" size="medium">{setup.saved ? 'ProofPass Setup' : 'Welcome to ProofPass: set up your consultancy'}</Heading>
      <Text>Tell ProofPass your business name and which Jira projects to use. Only a Jira admin can save this. Enter the business name only; never a student's name or any personal data.</Text>
      {setup.projects === null && <SectionMessage appearance="warning"><Text>ProofPass could not read the Jira project list right now. Try again in a moment.</Text></SectionMessage>}
      <Stack space="space.050"><Label labelFor="setup-name">Consultancy name</Label><Textfield id="setup-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Stack>
      <Stack space="space.050">
        <Label labelFor="setup-case">Case project (a Jira Service Management project; students raise requests here)</Label>
        <Select inputId="setup-case" options={caseOptions} value={caseOptions.find((o) => o.value === caseKey) ?? null} onChange={(o) => setCaseKey(o?.value ?? null)} placeholder="Choose a service project" />
      </Stack>
      <Stack space="space.050">
        <Label labelFor="setup-task">Task project (follow-up tasks are created here when a counsellor confirms a rule change)</Label>
        <Select inputId="setup-task" options={taskOptions} value={taskOptions.find((o) => o.value === taskKey) ?? null} onChange={(o) => setTaskKey(o?.value ?? null)} placeholder="Choose a Jira project" />
      </Stack>
      <Stack space="space.050">
        <Label labelFor="setup-country">Country pack</Label>
        <Select inputId="setup-country" options={countryOptions} value={countryOptions.find((o) => o.value === country) ?? null} onChange={(o) => setCountry(o?.value ?? country)} />
      </Stack>
      <Heading as="h4" size="small">Messages to students</Heading>
      <Stack space="space.050">
        <Label labelFor="setup-greeting">Greeting</Label>
        <Select inputId="setup-greeting" options={greetingOptions} value={greetingOptions.find((o) => o.value === greeting) ?? null} onChange={(o) => setGreeting(o?.value ?? 'default')} />
        <Text size="small" color="color.text.subtle">A fixed choice. ProofPass never stores a student's name, so the greeting cannot use one.</Text>
      </Stack>
      <Stack space="space.050">
        <Label labelFor="setup-signoff">Sign-off (one line, optional)</Label>
        <Textfield id="setup-signoff" value={signOff} maxLength={80} onChange={(e) => setSignOff(e.target.value)} />
        <Text size="small" color="color.text.subtle">Shown at the end of every student update, for example "Warm regards, Team Sunrise". Plain text, at most 80 characters. The counsellor still approves every message.</Text>
      </Stack>
      <Heading as="h4" size="small">Deadline alerts</Heading>
      <Stack space="space.050">
        <Label labelFor="setup-alerts">Alert days before the intake month starts</Label>
        <Textfield id="setup-alerts" value={alertDays} onChange={(e) => setAlertDays(e.target.value)} />
        <Text size="small" color="color.text.subtle">Up to 3 whole numbers from 1 to 60, for example 14, 7, 3. A case whose intake month starts within these days shows a badge and ranks higher on the Desk. The intake month is the only deadline ProofPass knows.</Text>
      </Stack>
      {result?.error && <SectionMessage appearance="error"><Text>{result.error}</Text></SectionMessage>}
      <Inline space="space.100">
        <Button appearance="primary" isDisabled={busy || !name.trim() || !caseKey || !taskKey} onClick={save}>Save setup</Button>
        {onCancel && <Button appearance="subtle" isDisabled={busy} onClick={onCancel}>Cancel</Button>}
      </Inline>
    </Stack>
  );
};

const AskAdmin = () => (
  <SectionMessage appearance="information" title="Ask your Jira admin to finish ProofPass setup">
    <Text>ProofPass has not been set up for this site yet. A Jira admin needs to open Today's Desk once and save the business name and project names. Nothing is wrong with your account.</Text>
  </SectionMessage>
);

// ---------- Counsellor hand verification (Phase 3, D-050) ----------
// A manual check: the counsellor opens the official page herself and records what she saw. It is shown as its own line
// and is never presented as a live check. Stored without any name or account id; the server checks she is an agent.
const HAND_APPEARANCE = { valid: 'default', expired: 'default', invalidated: 'default' };
const HandCheck = ({ s, isAdmin, onDone }) => {
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState(null);
  const [answer, setAnswer] = useState('present');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const h = s.lastHandVerified;
  const today = new Date().toISOString().slice(0, 10);
  const openDialog = async () => {
    setResult(null);
    setInfo(null);
    setOpen(true);
    setInfo(await invoke('getHandCheckInfo', { sourceId: s.sourceId }));
  };
  const save = async () => {
    setBusy(true);
    const r = await invoke('recordHandCheck', { sourceId: s.sourceId, result: answer, ruleVersionHash: info.ruleVersionHash });
    setBusy(false);
    setResult(r);
    if (r?.ok) { setOpen(false); await onDone(); }
  };
  const clear = async () => {
    setBusy(true);
    const r = await invoke('clearHandCheck', { sourceId: s.sourceId });
    setBusy(false);
    setResult(r);
    if (r?.ok) await onDone();
  };
  return (
    <Stack space="space.050">
      {h && (
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Lozenge appearance={h.state === 'valid' && h.result === 'not_present' ? 'removed' : HAND_APPEARANCE[h.state]}>
            {h.state === 'valid' ? 'Manual check' : h.state === 'expired' ? 'Manual check is older than 7 days' : 'Earlier manual check no longer applies'}
          </Lozenge>
          <Text color="color.text.subtle">{h.sentence}</Text>
        </Inline>
      )}
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Button appearance="subtle" spacing="compact" onClick={openDialog}>Record my check</Button>
        {h && isAdmin && <Button appearance="subtle" spacing="compact" isDisabled={busy} onClick={clear}>Clear record (Jira admin)</Button>}
      </Inline>
      {!open && result?.error && <ErrorMessage result={result} />}
      <ModalTransition>
        {open && (
          <Modal onClose={() => setOpen(false)}>
            <ModalHeader><ModalTitle>Record my check of this official page</ModalTitle></ModalHeader>
            <ModalBody>
              <Stack space="space.150">
                <Text>{'1. Open the official page and look for the wording below.'}</Text>
                <Inline><Link href={s.url} openNewTab>{s.title}</Link></Inline>
                {info === null && <Spinner label="Loading the wording to look for" />}
                {info?.error && <ErrorMessage result={info} />}
                {info?.quotes?.map((q) => (
                  <Stack key={q.title} space="space.025"><Text><Strong>{q.title}</Strong></Text><Text>{`"${q.quote}"`}</Text></Stack>
                ))}
                <Text>2. Say what you saw. This is recorded as a manual check by a counsellor. It is not a live check, and it holds no name or personal data. It counts for 7 days.</Text>
                <RadioGroup
                  name="hand-result"
                  options={[
                    { name: 'hand-result', value: 'present', label: `I checked this page on ${today} and the quote is present` },
                    { name: 'hand-result', value: 'not_present', label: `I checked this page on ${today} and the quote is not present` },
                  ]}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                />
                <ErrorMessage result={result?.ok ? null : result} />
              </Stack>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setOpen(false)}>Cancel</Button>
              <Button appearance="primary" isDisabled={busy || !info?.ruleVersionHash} onClick={save}>Record my check</Button>
            </ModalFooter>
          </Modal>
        )}
      </ModalTransition>
    </Stack>
  );
};

// ---------- Setup checklist (Phase 2) ----------
// States come from the server and are shown as they are: done, to do, unknown, sample data only, or "not checked by ProofPass".
const CHECK_LOZENGE = {
  done: ['success', 'Done'],
  todo: ['moved', 'To do'],
  unknown: ['default', 'Not known'],
  sample: ['new', 'SAMPLE DATA only'],
  manual: ['default', 'Not checked by ProofPass'],
};
const SetupChecklist = ({ desk, isAdmin, settings, onOpenSetup, onReload }) => (
  <Stack space="space.100">
    <Heading as="h3" size="medium">Setup checklist</Heading>
    {!isAdmin && <Text color="color.text.subtle">Read only. A Jira admin can change the setup.</Text>}
    {!isAdmin && settings?.config && <SettingsReadOnly config={settings.config} greetings={settings.greetings} />}
    {desk.setupChecklist.map((item) => (
      <Stack key={item.id} space="space.050">
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Lozenge appearance={CHECK_LOZENGE[item.state][0]}>{CHECK_LOZENGE[item.state][1]}</Lozenge>
          <Text><Strong>{item.label}</Strong></Text>
          {item.id === 'setup-saved' && isAdmin && <Button appearance="subtle" spacing="compact" onClick={onOpenSetup}>{item.state === 'done' ? 'Edit setup' : 'Set up ProofPass'}</Button>}
        </Inline>
        <Text color="color.text.subtle">{item.detail}</Text>
        {item.id === 'cases' && <SampleCases desk={desk} onDone={onReload} />}
      </Stack>
    ))}
  </Stack>
);

const SavedNotice = ({ note, siteUrl }) => (note ? (
  <SectionMessage appearance="success" title="Saved">
    <Stack space="space.050">
      <Text>{note.needsReopen ? `Open Today's Desk from the ${note.key} project to work on your cases.` : 'Your setup is saved and in use.'}</Text>
      {note.needsReopen && siteUrl && <Inline><Link href={`${siteUrl}/jira/servicedesk/projects/${note.key}/queues`}>{`Open the ${note.key} project queues, then choose Today's Desk`}</Link></Inline>}
    </Stack>
  </SectionMessage>
) : null);

// Saved values, read only (shown to people who are not Jira admins).
const SettingsReadOnly = ({ config, greetings }) => (
  <Stack space="space.050">
    <Text color="color.text.subtle">Current setup (read only)</Text>
    <Text>{`Consultancy: ${config.consultancyName || 'not set'} · case project ${config.caseProjectKey} · task project ${config.taskProjectKey}`}</Text>
    <Text>{`Student greeting: ${(greetings ?? []).find((g) => g.id === config.greetingStyle)?.label ?? 'Standard'} · sign-off: ${config.signOff || 'none'}`}</Text>
    <Text>{`Deadline alert days: ${(config.alertDays ?? []).join(', ')}`}</Text>
  </Stack>
);

// ---------- page ----------
const App = () => {
  const [setupInfo, setSetupInfo] = useState(null);
  const [showSetup, setShowSetup] = useState(false);
  const [savedNote, setSavedNote] = useState(null);
  const [siteUrl, setSiteUrl] = useState(null);
  const [desk, setDesk] = useState(null);
  const [openKey, setOpenKey] = useState(null);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState(null);
  const [dossier, setDossier] = useState(null);
  const [writing, setWriting] = useState(false);

  const loadSetup = async () => setSetupInfo(await invoke('getSetup'));
  const load = async () => {
    const [d, s] = await Promise.all([invoke('getDesk'), invoke('getSetup')]);
    setSetupInfo(s);
    setDesk(d);
  };
  useEffect(() => {
    load();
    view.getContext().then((c) => setSiteUrl(typeof c?.siteUrl === 'string' ? c.siteUrl.replace(/\/$/, '') : null)).catch(() => {});
  }, []);
  const onSetupSaved = async (r) => {
    setShowSetup(false);
    setSavedNote({ key: r.config.caseProjectKey, needsReopen: r.needsReopen });
    await loadSetup();
    setDesk(await invoke('getDesk'));
  };

  const checkNow = async () => {
    setChecking(true);
    const r = await invoke('checkNow');
    setCheckResult(r);
    if (r?.desk) setDesk(r.desk);
    setChecking(false);
  };
  const writeDossier = async () => {
    setWriting(true);
    setDossier(await invoke('writeDossier'));
    setWriting(false);
  };

  if (desk === null) {
    return <EmptyState header="Loading Today's Desk" description="Reading cases and the last confirmed official sources." isLoading />;
  }
  const isAdmin = setupInfo?.isAdmin === true && !setupInfo.error;
  if (showSetup || (isAdmin && !setupInfo.saved && (desk.setup?.blocking || desk.code === 'not_agent'))) {
    return (
      <Stack space="space.200">
        {showOwnDeskHeading(setupInfo) && <Heading size="large">Today's Desk</Heading>}
        <Box xcss={card}>
          <SetupForm setup={setupInfo} onSaved={onSetupSaved} onCancel={setupInfo.saved || desk.cases ? () => setShowSetup(false) : null} />
        </Box>
      </Stack>
    );
  }
  if (setupInfo && !isAdmin && setupInfo.saved === false && (desk.setup?.blocking || desk.code === 'not_agent')) {
    return (
      <Stack space="space.200">
        <Heading size="large">Today's Desk</Heading>
        <AskAdmin />
      </Stack>
    );
  }
  if (desk.error) {
    return (
      <Stack space="space.200">
        <Heading size="large">Today's Desk</Heading>
        <ErrorMessage result={desk} />
        <Text>Nothing was changed. Try again; if it keeps failing, ask a Jira admin to check that ProofPass is installed on this site.</Text>
        <Button appearance="primary" onClick={() => { setDesk(null); load(); }}>Try again</Button>
      </Stack>
    );
  }

  if (desk.setup?.blocking) {
    return (
      <Stack space="space.200">
        <Heading size="large">{desk.consultancyName ? `${desk.consultancyName} · Today's Desk` : "Today's Desk"}</Heading>
        <SavedNotice note={savedNote} siteUrl={siteUrl} />
        <SetupMessage setup={desk.setup} />
        {isAdmin && <Inline><Button onClick={() => setShowSetup(true)}>Change ProofPass Setup</Button></Inline>}
      </Stack>
    );
  }

  const open = desk.cases.find((c) => c.requestKey === openKey) ?? null;
  const anySample = desk.cases.some((c) => c.sampleData);
  const needing = desk.metrics.casesNeedingReview;
  const top = desk.cases[0] ?? null;
  const sourceCount = desk.sources.length;
  const confirmedCount = desk.sources.filter((s) => s.status === 'confirmed').length;
  const blockedCount = desk.sources.filter((s) => s.status === 'live_check_failed').length;
  const nextCheck = desk.sources.filter((s) => s.cooldown.inCooldown).map((s) => s.cooldown.nextAllowedAt).sort()[0] ?? null;

  const caseCell = (c, i) => {
    const content = (
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Text><Strong>{c.requestKey}</Strong></Text>
        {c.sampleData && <Lozenge appearance={SAMPLE_APPEARANCE}>SAMPLE DATA</Lozenge>}
      </Inline>
    );
    return content;
  };
  const rows = desk.cases.map((c, i) => ({
    key: c.requestKey,
    cells: [
      {
        key: 'rank',
        content: i === 0 && needing > 0 ? (
          <Inline space="space.075" alignBlock="center" shouldWrap><Text weight="bold">{String(c.rank)}</Text><Lozenge appearance="inprogress">Start here</Lozenge></Inline>
        ) : String(c.rank),
      },
      { key: 'key', content: caseCell(c, i) },
      { key: 'intake', content: c.facts.intakeMonth ?? 'Not recorded' },
      { key: 'why', content: <Chips chips={c.chips} hide={['intake']} /> },
      {
        key: 'actions',
        content: (
          <Inline space="space.150" alignBlock="center">
            <Button onClick={() => setOpenKey(c.requestKey)}>{`Review ${c.requestKey}`}</Button>
            <Link href={`/browse/${c.requestKey}`} openNewTab>{`Open ${c.requestKey} in Jira`}</Link>
          </Inline>
        ),
      },
    ],
  }));
  // A failed live check is never hidden, but it is shown calmly: neutral lozenge, plain sentence, the date of the result still shown.
  const STALE_DAYS = 7; // same threshold as the agent's stale rule (copilot.js STALE_AFTER_DAYS); display only
  const isOld = (s) => s.lastConfirmedAt && Date.now() - Date.parse(s.lastConfirmedAt) > STALE_DAYS * 86400000;
  const BLOCKED_WHY = 'The official site blocks automated checks from this cloud, so ProofPass cannot read it live here. You can check the page by hand with the link below.';
  const sourceNote = (s) => {
    if (s.status === 'never_checked') return 'Not checked yet. Choose Check sources now.';
    if (s.status !== 'live_check_failed') return `Last confirmed ${utc(s.lastConfirmedAt)}`;
    if (!s.lastConfirmedAt && s.buildTimeText) return `${s.buildTimeText}. This is not a live check.`;
    const reason = s.lastAttemptReason ?? 'did not complete';
    const http = /HTTP \d+/.exec(reason)?.[0];
    const what = /^blocked by the site/.test(reason) ? `was blocked by the site${http ? ` (${http})` : ''}` : `did not complete (${reason})`;
    const attempt = s.lastAttemptAt ? `The latest live check, on ${utc(s.lastAttemptAt)}, ${what}.` : `The latest live check ${what}.`;
    if (!s.lastConfirmedAt) return `${attempt} There is no confirmed result yet.`;
    return `${attempt} Showing the last confirmed result from ${utc(s.lastConfirmedAt)}.${isOld(s) ? ` That result is more than ${STALE_DAYS} days old: this source needs a new live check.` : ''}`;
  };
  const sourceRows = desk.sources.map((s) => ({
    key: s.sourceId,
    cells: [
      {
        key: 'source',
        content: (
          <Stack space="space.050">
            <Link href={s.url} openNewTab>
              {s.title}
            </Link>
            <Text>{`${s.label} · ${s.sourceId}${s.fingerprint ? ` · page snapshot ${s.fingerprint}` : ''}`}</Text>
          </Stack>
        ),
      },
      {
        key: 'status',
        content: (
          <Lozenge appearance={s.status === 'confirmed' ? 'success' : 'default'}>
            {s.status === 'confirmed' ? 'Confirmed' : s.status === 'live_check_failed' ? (isOld(s) ? 'Needs a new live check' : 'Live check blocked') : 'Not checked yet'}
          </Lozenge>
        ),
      },
      {
        key: 'confirmed',
        content: s.status === 'live_check_failed' ? (
          <Stack space="space.050">
            <Text>{sourceNote(s)}</Text>
            {/^blocked by the site/.test(s.lastAttemptReason ?? '') || (!s.lastAttemptReason && s.buildTimeText) ? <Text color="color.text.subtle">{BLOCKED_WHY}</Text> : null}
            <Link href={s.url} openNewTab>Open official page</Link>
            <HandCheck s={s} isAdmin={isAdmin} onDone={load} />
          </Stack>
        ) : (
          <Stack space="space.050">
            <Text>{sourceNote(s)}</Text>
            <HandCheck s={s} isAdmin={isAdmin} onDone={load} />
          </Stack>
        ),
      },
      { key: 'cooldown', content: s.cooldown.inCooldown ? `After ${utc(s.cooldown.nextAllowedAt)}` : 'Available now' },
    ],
  }));

  return (
    <Stack space="space.400">
      <Stack space="space.075">
        {desk.consultancyName && <Heading as="h2" size="xlarge">{desk.consultancyName}</Heading>}
        {desk.consultancyName && <Text size="large" weight="semibold" color="color.text.subtle">Today's Desk</Text>}
        <Heading as={desk.consultancyName ? 'h3' : 'h2'} size={desk.consultancyName ? 'medium' : 'large'}>ProofPass: every student's case, every rule change, one desk.</Heading>
        <Inline space="space.100" alignBlock="center" shouldWrap>
          {anySample && <Lozenge appearance={SAMPLE_APPEARANCE}>SAMPLE DATA</Lozenge>}
          <Text color="color.text.subtle">{`${desk.packTitle} · pack ${desk.packVersion}`}</Text>
          {isAdmin && setupInfo.saved && <Button appearance="subtle" spacing="compact" onClick={() => setShowSetup(true)}>ProofPass Setup</Button>}
        </Inline>
        <Text color="color.text.subtle">A flagged case needs counsellor review; ProofPass never decides outcomes. Students see only what their counsellor approves.</Text>
      </Stack>

      <SavedNotice note={savedNote} siteUrl={siteUrl} />
      {isAdmin && !setupInfo.saved && (
        <SectionMessage appearance="information" title="Welcome to ProofPass: finish setup">
          <Stack space="space.100">
            <Text>This site is running with the default project names. Save your consultancy name and project names so ProofPass uses your own projects.</Text>
            <Inline><Button appearance="primary" onClick={() => setShowSetup(true)}>Set up ProofPass</Button></Inline>
          </Stack>
        </SectionMessage>
      )}
      {desk.setup && <SetupMessage setup={desk.setup} />}
      {desk.setupChecklist && <Box xcss={card}><SetupChecklist desk={desk} isAdmin={isAdmin} settings={setupInfo} onOpenSetup={() => setShowSetup(true)} onReload={load} /></Box>}

      {needing > 0 && top ? (
        <Box xcss={startCard}>
          <Stack space="space.100">
            <Inline space="space.100" alignBlock="center" shouldWrap>
              <Lozenge appearance="inprogress">Start here</Lozenge>
              <Heading as="h3" size="medium">{`Start with ${top.requestKey}: it is the most urgent case today`}</Heading>
              {top.sampleData && <Lozenge appearance={SAMPLE_APPEARANCE}>SAMPLE DATA</Lozenge>}
            </Inline>
            <Chips chips={top.chips} />
            <Inline space="space.200" alignBlock="center" shouldWrap>
              <Button appearance="primary" onClick={() => setOpenKey(top.requestKey)}>{`Review ${top.requestKey}`}</Button>
              <Link href={`/browse/${top.requestKey}`} openNewTab>{`Open ${top.requestKey} in Jira`}</Link>
            </Inline>
          </Stack>
        </Box>
      ) : (
        <Box xcss={clearCard}>
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Lozenge appearance="success">All clear</Lozenge>
            <Text>No case needs review right now. Choose Check sources now to look for new rule changes.</Text>
          </Inline>
        </Box>
      )}

      <Inline space="space.200" alignBlock="stretch" shouldWrap>
        <Metric
          value={needing}
          label="Cases needing review"
          note={`Out of ${desk.cases.length} cases`}
          explain={METRIC_HELP.needing}
          alert={needing > 0}
          tint={needing > 0 ? tintAttention : tintCalm}
          status={needing > 0 ? 'Needs attention' : 'All clear'}
        />
        <Metric value={`${desk.metrics.ruleChangesReviewed} of ${desk.metrics.ruleChangesTotal}`} label="Rule changes reviewed" tint={tintInfo} note={desk.changes.some((c) => c.basis === 'build-time capture') ? 'From the official page (build-time capture)' : 'Confirmed on the live official page'} explain={METRIC_HELP.reviewed} />
        <Metric
          value={hours(desk.metrics.medianReviewMs)}
          label="Median review time"
          tint={tintCalm}
          note={`Based on ${desk.metrics.decisionsRecorded} decision${desk.metrics.decisionsRecorded === 1 ? '' : 's'}`}
          explain={METRIC_HELP.median}
        />
      </Inline>

      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Lozenge appearance="default">
          {blockedCount === 0 && confirmedCount === sourceCount ? 'Sources confirmed' : 'Sources partly confirmed'}
        </Lozenge>
        <Text>
          {blockedCount === 0 && confirmedCount === sourceCount
            ? `All ${sourceCount} official sources were confirmed by the last live check.`
            : `${confirmedCount} of ${sourceCount} official sources confirmed by the last live check${blockedCount ? `; ${blockedCount} blocked, so the last confirmed result is shown` : ''}. Details are under Official sources.`}
        </Text>
      </Inline>

      <Box xcss={card}>
      <Stack space="space.150">
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Heading as="h3" size="medium">Cases, most urgent first</Heading>
          <Tooltip content={RANK_HELP}>
            <Button appearance="subtle" spacing="compact">How are cases ordered?</Button>
          </Tooltip>
        </Inline>
        <DynamicTable
          label="Cases ordered by urgency"
          head={caseHead}
          rows={rows}
          emptyView={<EmptyState header="No cases yet" description="Cases appear here once requests exist in this service project. Create a request, then reload this page." />}
        />
      </Stack>
      </Box>

      <Box xcss={card}>
      <Stack space="space.150">
        <Heading as="h3" size="medium">Official sources</Heading>
        <Text>Checked once a day, and at most every 6 hours per source. If a live check fails, the last confirmed result is shown and labelled.</Text>
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Button appearance="primary" onClick={checkNow} isDisabled={checking || !desk.checkNowAllowed}>Check sources now</Button>
          <Button onClick={writeDossier} isDisabled={writing}>Update Confluence page</Button>
          {!desk.checkNowAllowed && <Text>{nextCheck ? `Checking is available again after ${utc(nextCheck)}.` : 'Checking is not available right now.'}</Text>}
        </Inline>
        {(checking || writing) && <Spinner label={checking ? 'Checking official sources' : 'Updating the Confluence page'} />}
        {checkResult?.refused && (
          <SectionMessage appearance="information" title="Check not started">
            <Text>{`${checkResult.message ?? 'Not allowed right now.'}${checkResult.nextAllowedAt ? ` Try again after ${utc(checkResult.nextAllowedAt)}.` : ''}`}</Text>
          </SectionMessage>
        )}
        {checkResult?.desk && !checkResult.error && !checkResult.refused && (
          <SectionMessage appearance="success" title="Check finished">
            <Text>The table below shows the result for each source. A blocked source keeps its last confirmed result.</Text>
          </SectionMessage>
        )}
        <ErrorMessage result={checkResult} />
        <DynamicTable label="Official sources" head={sourceHead} rows={sourceRows} emptyView={<Text>No sources in this pack.</Text>} />
        {desk.changes.length === 0 ? (
          <SectionMessage appearance="information">
            <Text>No rule change has been read from an official page yet.</Text>
          </SectionMessage>
        ) : (
          <Text>{`Rule changes ${desk.changes.some((c) => c.basis === 'build-time capture') ? 'from the official page, build-time capture (the live check is blocked)' : 'confirmed on the live page'}: ${desk.changes.length} (from ${[...new Set(desk.changes.map((c) => c.effectiveFrom))].join(', ')}); ${reviewedTail(desk)}`}</Text>
        )}
        <ErrorMessage result={dossier} />
        {dossier && !dossier.error && !dossier.refused && (
          <SectionMessage appearance="success" title="Confluence page saved">
            <Text>
              {dossier.action === 'noop'
                ? `Nothing changed (version ${dossier.version}): no source status changed since the last update.`
                : `Page ${dossier.action === 'create' ? 'created' : 'updated'} (version ${dossier.version}).`}
            </Text>
            {dossier.url && (
              <Link href={dossier.url} openNewTab>
                Open the Confluence page
              </Link>
            )}
          </SectionMessage>
        )}
      </Stack>
      </Box>

      {anySample && (
        <Stack space="space.100">
          <Heading as="h3" size="small">Demo tools</Heading>
          <ResetMetrics onDone={load} />
        </Stack>
      )}

      <ModalTransition>{open && <CaseModal key={open.requestKey} c={open} desk={desk} onClose={() => setOpenKey(null)} onReload={load} />}</ModalTransition>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
