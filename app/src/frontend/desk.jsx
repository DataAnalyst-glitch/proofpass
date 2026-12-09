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
import { invoke, rovo } from '@forge/bridge';

// Display only: every value (impact, rank, chips, checklist status) is computed server-side.
const tile = xcss({ backgroundColor: 'elevation.surface.sunken', padding: 'space.200', borderRadius: 'border.radius.200', minWidth: '200px' });
const metricTile = xcss({ backgroundColor: 'elevation.surface.sunken', padding: 'space.200', borderRadius: 'border.radius.200', width: '300px' });
const quoteBox = xcss({ backgroundColor: 'elevation.surface.sunken', padding: 'space.150', borderRadius: 'border.radius', width: '48%' });

const STATUS_TEXT = { not_started: 'Not started', collected: 'Collected', verified_by_counsellor: 'Verified by counsellor', re_verify: 'Re-verify' };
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
const Metric = ({ value, label, explain }) => (
  <Tooltip content={explain}>
    <Box xcss={metricTile}>
      <Stack space="space.050">
        <Heading size="large">{String(value)}</Heading>
        <Text>{label}</Text>
        <Text size="small">{explain}</Text>
      </Stack>
    </Box>
  </Tooltip>
);
const METRIC_HELP = {
  needing: 'Cases with at least one rule change still needing a counsellor decision (including superseded decisions) or a checklist item to re-verify.',
  reviewed: 'Rule changes confirmed on the live official page for which no flagged case still needs a decision.',
  median: 'Median time from the rule change being detected (or a decision being superseded) to the counsellor decision. Anonymous counts only.',
};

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

const StudentUpdate = ({ c, onReload }) => {
  const [draft, setDraft] = useState(null);
  const [variant, setVariant] = useState('english');
  const [telugu, setTelugu] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [rovoNote, setRovoNote] = useState(null);
  const loadDraft = async () => setDraft(await invoke('draftStudentUpdate', { requestKey: c.requestKey }));
  // Tab panels mount when the case window opens, so rebuild the draft whenever the case's decisions, checklist or
  // published updates change: the counsellor must always see exactly the text that would be published.
  const draftInputs = [c.requestKey, ...c.receipts.map((r) => `${r.receiptId}:${r.status}`), ...c.checklist.map((i) => i.displayStatus), c.studentUpdates.length].join('|');
  useEffect(() => { setDraft(null); loadDraft(); }, [draftInputs]);

  if (draft === null) return <Spinner label="Building the draft from the case's confirmed decisions" />;
  if (draft.error || draft.refused) return <ErrorMessage result={draft.error ? draft : { error: draft.reason ?? 'Not allowed.' }} />;
  const current = variant === 'simple' ? draft.simple : draft.english;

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
    if (r?.published) { setTelugu(''); setReviewed(false); await onReload(); await loadDraft(); }
  };
  const teluguBlocked = variant === 'english' && telugu.trim() && !reviewed;

  return (
    <Stack space="space.200">
      <SectionMessage appearance="information">
        <Text>Nothing here reaches the student until you choose Approve & publish and confirm. The text is built from the pack template, this case's current confirmed decisions, its checklist and the official sources.</Text>
      </SectionMessage>
      {result?.published && <SectionMessage appearance="success"><Text>{`Published to the student portal: ${result.updates.map((u) => u.title).join(' + ')}.`}</Text></SectionMessage>}
      {result?.alreadyPublished && <SectionMessage appearance="information"><Text>Already published. Nothing new was sent.</Text></SectionMessage>}
      <ErrorMessage result={result} />
      <Label labelFor="variant">Version</Label>
      <RadioGroup name="variant" options={VARIANT_OPTIONS} value={variant} onChange={(e) => { setVariant(e.target.value); setConfirming(false); }} />
      <Box xcss={tile}>
        <Stack space="space.100">
          <Inline space="space.100"><Lozenge appearance="moved">{current.label}</Lozenge><Strong>{current.title}</Strong></Inline>
          <Lines text={current.text} />
        </Stack>
      </Box>
      {variant === 'english' && (
        <Stack space="space.100">
          <Heading size="small">Telugu version (optional)</Heading>
          <Inline space="space.100" alignBlock="center">
            <Button onClick={openTranslation}>Translate with ProofPass Copilot</Button>
            {rovoNote && <Text>{rovoNote}</Text>}
          </Inline>
          <Label labelFor={`te-${c.requestKey}`}>AI-assisted translation — reviewed by counsellor</Label>
          <TextArea key={`te-${c.requestKey}-${c.studentUpdates.length}`} id={`te-${c.requestKey}`} maxLength={4000} onChange={(e) => setTelugu(e.target.value)} placeholder="Paste the translation here after reviewing it against the English text." />
          <Checkbox value="reviewed" label="I reviewed this translation against the English text" isChecked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />
        </Stack>
      )}
      {!confirming ? (
        <Inline space="space.100">
          <Button appearance="primary" onClick={() => setConfirming(true)} isDisabled={busy || Boolean(teluguBlocked)}>Approve & publish to student</Button>
          {teluguBlocked && <Text>Tick the review box to publish the translation.</Text>}
        </Inline>
      ) : (
        <SectionMessage appearance="warning" title="Publish to the student portal?">
          <Text>{`The student on ${c.requestKey} will see the ${variant === 'simple' ? 'Simple English' : 'English'} text above${telugu.trim() && variant === 'english' ? ' and the reviewed Telugu translation' : ''} in their portal, with the official sources and the disclaimer. This cannot be unpublished from Today's Desk.`}</Text>
          <Inline space="space.100">
            <Button appearance="warning" onClick={publish} isDisabled={busy}>Yes, publish now</Button>
            <Button appearance="subtle" onClick={() => setConfirming(false)}>Cancel</Button>
          </Inline>
        </SectionMessage>
      )}
      {busy && <Spinner label="Publishing" />}
      <Heading size="small">{`Published to the student (${c.studentUpdates.length})`}</Heading>
      {c.studentUpdates.length === 0 ? (
        <Text>Nothing has been published to the student for this request.</Text>
      ) : (
        c.studentUpdates.map((u) => (
          <Text key={u.updateId}>{`${day(u.publishedAt)} · ${u.title}${u.aiAssisted ? ' · AI-assisted translation, reviewed by counsellor' : ''}`}</Text>
        ))
      )}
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

const Chips = ({ chips }) => (
  <Inline space="space.050" shouldWrap>
    {chips.map((c) => (
      <Lozenge key={c.kind + c.text} appearance={c.appearance} maxWidth={360}>
        {c.text}
      </Lozenge>
    ))}
  </Inline>
);

const caseHead = {
  cells: [
    { key: 'rank', content: '#' },
    { key: 'key', content: 'Case' },
    { key: 'intake', content: 'Intake' },
    { key: 'why', content: 'Why ranked' },
    { key: 'actions', content: 'Actions' },
  ],
};

const sourceHead = {
  cells: [
    { key: 'source', content: 'Official source' },
    { key: 'status', content: 'Status' },
    { key: 'confirmed', content: 'Last confirmed' },
    { key: 'cooldown', content: 'Next live check' },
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
        <Lozenge appearance={REVIEW_APPEARANCE[r.state]} maxWidth={360}>{r.stateText}</Lozenge>
        {r.followUpTask && <Link href={`/browse/${r.followUpTask}`}>{`Follow-up task ${r.followUpTask}`}</Link>}
      </Inline>
      {r.supersededReason && (
        <SectionMessage appearance="warning" title="Decision superseded: needs re-review">
          <Text>{r.supersededReason}</Text>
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
            <Lozenge appearance={r.status === 'current' ? 'success' : 'removed'}>{r.status === 'current' ? 'Current' : 'Superseded: needs re-review'}</Lozenge>
            {r.label && <Lozenge appearance="new">{r.label}</Lozenge>}
          </Inline>
          <Text>{`${r.ruleTitle} · official version ${r.ruleVersion} · decided ${utc(r.decidedAt)} · engine ${r.engineVersion} · ${r.receiptId}`}</Text>
          {r.supersededReason && <Text>{`Why superseded: ${r.supersededReason}`}</Text>}
          {r.reasonText && <Text>{`Reason: ${r.reasonText}`}</Text>}
          {r.reEvaluation && <Text>{`Engine re-check after the correction: ${r.reEvaluation.before} → ${r.reEvaluation.after}`}</Text>}
          {r.note && <Text>{`Note: ${r.note}`}</Text>}
          {r.matchedConditions.length > 0 && <Text>{`Matched case facts: ${r.matchedConditions.join('; ')}`}</Text>}
          <Inline space="space.200" shouldWrap>
            {r.evidence.map((e) => (
              <Link key={e.label} href={e.url} openNewTab>
                {`${e.label} (${e.lastConfirmedAt ? `last confirmed ${utc(e.lastConfirmedAt)}` : `archived ${day(e.archivedAt)}`}, quote ${e.quoteHash.slice(0, 12)})`}
              </Link>
            ))}
            {r.followUpTask && <Link href={`/browse/${r.followUpTask}`}>{`Follow-up task ${r.followUpTask}`}</Link>}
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
            <Evidence impact={i} />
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
            {i.reVerifyReason && <Text>{i.reVerifyReason}</Text>}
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
        to Re-verify when its official source changes after the verified date.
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

const FactsForm = ({ c, schema, onSave, saving }) => {
  const [draft, setDraft] = useState(() => {
    const d = {};
    for (const f of schema) d[f.name] = c.facts[f.name] ?? (f.type === 'enum' ? 'unknown' : null);
    return d;
  });
  const [monthError, setMonthError] = useState(false);
  const save = () => {
    const month = draft.intakeMonth;
    if (month !== null && month !== '' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) { setMonthError(true); return; }
    setMonthError(false);
    const facts = {};
    for (const f of schema) facts[f.name] = f.type === 'month' ? (draft[f.name] ? draft[f.name] : null) : draft[f.name];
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

const CaseModal = ({ c, desk, onClose, onReload }) => {
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const run = async (name, payload, okText) => {
    if (saving) return; // one request at a time (double-click guard; the server is idempotent as well)
    setSaving(true);
    const r = await invoke(name, payload);
    setResult(r?.error || r?.refused ? r : { ok: typeof okText === 'function' ? okText(r) : okText });
    if (!r?.error && !r?.refused) await onReload();
    setSaving(false);
  };
  return (
    <Modal onClose={onClose} width="x-large">
      <ModalHeader>
        <ModalTitle>{`${c.requestKey} · rank ${c.rank}`}</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <Stack space="space.200">
          <Inline space="space.100" shouldWrap>
            {c.sampleData && <Lozenge appearance="new">SAMPLE DATA</Lozenge>}
            <Chips chips={c.chips} />
          </Inline>
          {result?.ok && (
            <SectionMessage appearance="success">
              <Text>{result.ok}</Text>
            </SectionMessage>
          )}
          <ErrorMessage result={result} />
          {saving && <Spinner label="Saving" />}
          <Tabs id={`case-${c.requestKey}`}>
            <TabList>
              <Tab>{`Rule changes (${c.impacts.length})`}</Tab>
              <Tab>{`Checklist (${c.checklist.filter((i) => i.displayStatus === 're_verify').length} to re-verify)`}</Tab>
              <Tab>Case facts</Tab>
              <Tab>{`Receipts (${c.receipts.length})`}</Tab>
              <Tab>{`Student update (${c.studentUpdates.length} published)`}</Tab>
            </TabList>
            <TabPanel>
              <Box paddingBlock="space.200">
                <Impacts c={c} schema={desk.factSchema} saving={saving} onDecide={(payload) => run('decideImpact', payload, decisionMessage)} />
              </Box>
            </TabPanel>
            <TabPanel>
              <Box paddingBlock="space.200">
                <Checklist c={c} saving={saving} onSave={(itemId, status) => run('saveChecklistItem', { requestKey: c.requestKey, itemId, status }, 'Checklist status saved.')} />
              </Box>
            </TabPanel>
            <TabPanel>
              <Box paddingBlock="space.200">
                <FactsForm c={c} schema={desk.factSchema} saving={saving} onSave={(facts) => run('saveCaseFacts', { requestKey: c.requestKey, facts }, 'Case facts saved. Impact recalculated.')} />
              </Box>
            </TabPanel>
            <TabPanel>
              <Box paddingBlock="space.200">
                <Receipts c={c} />
              </Box>
            </TabPanel>
            <TabPanel>
              <Box paddingBlock="space.200">
                <StudentUpdate c={c} onReload={onReload} />
              </Box>
            </TabPanel>
          </Tabs>
        </Stack>
      </ModalBody>
      <ModalFooter>
        <Link href={`/browse/${c.requestKey}`}>{`Open ${c.requestKey} in Jira Service Management`}</Link>
        <Button appearance="subtle" onClick={onClose}>
          Close
        </Button>
      </ModalFooter>
    </Modal>
  );
};

// ---------- page ----------
const App = () => {
  const [desk, setDesk] = useState(null);
  const [openKey, setOpenKey] = useState(null);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState(null);
  const [dossier, setDossier] = useState(null);
  const [writing, setWriting] = useState(false);

  const load = async () => setDesk(await invoke('getDesk'));
  useEffect(() => {
    load();
  }, []);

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
  if (desk.error) {
    return (
      <Stack space="space.200">
        <Heading size="large">Today's Desk</Heading>
        <ErrorMessage result={desk} />
        <Button onClick={() => { setDesk(null); load(); }}>Try again</Button>
      </Stack>
    );
  }

  const open = desk.cases.find((c) => c.requestKey === openKey) ?? null;
  const anySample = desk.cases.some((c) => c.sampleData);
  const rows = desk.cases.map((c) => ({
    key: c.requestKey,
    cells: [
      { key: 'rank', content: String(c.rank) },
      {
        key: 'key',
        content: (
          <Stack space="space.050">
            <Text>
              <Strong>{c.requestKey}</Strong>
            </Text>
            {c.sampleData && <Lozenge appearance="new">SAMPLE DATA</Lozenge>}
          </Stack>
        ),
      },
      { key: 'intake', content: c.facts.intakeMonth ?? 'Not recorded' },
      { key: 'why', content: <Chips chips={c.chips} /> },
      {
        key: 'actions',
        content: (
          <Inline space="space.100" alignBlock="center">
            <Button onClick={() => setOpenKey(c.requestKey)}>{`Review ${c.requestKey}`}</Button>
            <Link href={`/browse/${c.requestKey}`}>Open case</Link>
          </Inline>
        ),
      },
    ],
  }));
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
            <Text>{`${s.label} · ${s.sourceId}${s.fingerprint ? ` · fingerprint ${s.fingerprint}` : ''}`}</Text>
          </Stack>
        ),
      },
      {
        key: 'status',
        content: (
          <Lozenge appearance={s.status === 'confirmed' ? 'success' : s.status === 'live_check_failed' ? 'moved' : 'default'}>
            {s.status === 'confirmed' ? 'Confirmed' : s.status === 'live_check_failed' ? 'Live check failed' : 'Not checked yet'}
          </Lozenge>
        ),
      },
      { key: 'confirmed', content: s.fallbackLabel },
      { key: 'cooldown', content: s.cooldown.inCooldown ? `After ${utc(s.cooldown.nextAllowedAt)}` : 'Available now' },
    ],
  }));

  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading size="large">ProofPass: every student's case, every rule change, one desk.</Heading>
        <Text>Counsellors track each student's case day to day and see who is affected when visa rules change. Students see only what their counsellor has approved.</Text>
        {anySample && (
          <Inline>
            <Lozenge appearance="new">SAMPLE DATA</Lozenge>
          </Inline>
        )}
        <Text>{`${desk.packTitle} · pack ${desk.packVersion}. A flagged case needs counsellor review; ProofPass never decides outcomes.`}</Text>
      </Stack>

      <Inline space="space.200" shouldWrap>
        <Metric value={desk.metrics.casesNeedingReview} label="Cases needing review" explain={METRIC_HELP.needing} />
        <Metric value={`${desk.metrics.ruleChangesReviewed} of ${desk.metrics.ruleChangesTotal}`} label="Rule changes reviewed" explain={METRIC_HELP.reviewed} />
        <Metric value={hours(desk.metrics.medianReviewMs)} label={`Median review time (${desk.metrics.decisionsRecorded} decisions)`} explain={METRIC_HELP.median} />
      </Inline>
      {anySample && <ResetMetrics onDone={load} />}

      <Stack space="space.100">
        <Heading size="medium">Cases, most urgent first</Heading>
        <Text>Ranked by: rule changes still needing a decision (including superseded decisions), then items to re-verify, then soonest intake, then missing case facts.</Text>
        <DynamicTable
          label="Cases ranked by urgency"
          head={caseHead}
          rows={rows}
          emptyView={<EmptyState header="No cases yet" description="Requests in this service project appear here once created." />}
        />
      </Stack>

      <Stack space="space.100">
        <Heading size="medium">Official sources</Heading>
        <Text>Checked once a day and at most every 6 hours per source. If a live check fails, the last confirmed result is used and labelled.</Text>
        <Inline space="space.100">
          <Button appearance="primary" onClick={checkNow} isDisabled={checking || !desk.checkNowAllowed}>
            {desk.checkNowAllowed ? 'Check now' : 'Check now (cooling down)'}
          </Button>
          <Button onClick={writeDossier} isDisabled={writing}>
            Update Confluence dossier
          </Button>
        </Inline>
        {checking && <Spinner label="Checking official sources" />}
        {checkResult?.refused && (
          <SectionMessage appearance="information">
            <Text>{`${checkResult.message ?? 'Not allowed right now.'}${checkResult.nextAllowedAt ? ` Next check after ${utc(checkResult.nextAllowedAt)}.` : ''}`}</Text>
          </SectionMessage>
        )}
        <ErrorMessage result={checkResult} />
        <DynamicTable label="Official sources" head={sourceHead} rows={sourceRows} emptyView={<Text>No sources in this pack.</Text>} />
        {desk.changes.length === 0 ? (
          <SectionMessage appearance="information">
            <Text>No rule change has been confirmed on the live official page yet.</Text>
          </SectionMessage>
        ) : (
          <Text>{`Rule changes confirmed on the live page: ${desk.changes.length} (from ${[...new Set(desk.changes.map((c) => c.effectiveFrom))].join(', ')}); ${desk.metrics.ruleChangesReviewed} fully reviewed by counsellors.`}</Text>
        )}
        <ErrorMessage result={dossier} />
        {dossier && !dossier.error && !dossier.refused && (
          <SectionMessage appearance="success">
            <Text>
              {dossier.action === 'noop'
                ? `Dossier unchanged (version ${dossier.version}): no source fingerprint or status changed.`
                : `Dossier ${dossier.action === 'create' ? 'created' : 'updated'} (version ${dossier.version}).`}
            </Text>
            {dossier.url && (
              <Link href={dossier.url} openNewTab>
                Open dossier page
              </Link>
            )}
          </SectionMessage>
        )}
      </Stack>

      <ModalTransition>{open && <CaseModal key={open.requestKey} c={open} desk={desk} onClose={() => setOpenKey(null)} onReload={load} />}</ModalTransition>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
