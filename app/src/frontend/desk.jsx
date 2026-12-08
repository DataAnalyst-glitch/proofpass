import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button,
  ButtonGroup,
  DynamicTable,
  Heading,
  Link,
  Lozenge,
  SectionMessage,
  Stack,
  Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const requestHead = {
  cells: [
    { key: 'key', content: 'Key' },
    { key: 'summary', content: 'Summary' },
    { key: 'status', content: 'Status' },
  ],
};

const sourceHead = {
  cells: [
    { key: 'source', content: 'Source' },
    { key: 'status', content: 'HTTP status' },
    { key: 'hash', content: 'SHA-256 (first 12)' },
    { key: 'fetched', content: 'Fetched at (UTC)' },
    { key: 'stable', content: 'Same as previous check' },
  ],
};

const impactHead = {
  cells: [
    { key: 'key', content: 'Request' },
    { key: 'matched', content: 'Matched' },
    { key: 'why', content: 'Why (conditions)' },
    { key: 'missing', content: 'Missing facts' },
    { key: 'rule', content: 'Rule + evidence' },
  ],
};

const matchedLozenge = (m) => {
  if (m === true) return <Lozenge appearance="moved">Needs counsellor review</Lozenge>;
  if (m === 'unknown') return <Lozenge appearance="inprogress">Cannot tell yet</Lozenge>;
  return <Lozenge appearance="default">Not matched</Lozenge>;
};

const ruleCell = (r) => {
  if (!r.ruleId) return <Text>-</Text>;
  return (
    <Stack space="space.050">
      <Text>
        {r.ruleId}: {r.ruleTitle}
      </Text>
      {r.needsCounsellorConfirmation && <Lozenge appearance="removed">Needs counsellor confirmation</Lozenge>}
      {r.evidence && (
        <Text>
          <Link href={r.evidence.liveUrl} openNewTab>
            {r.evidence.liveLabel} (from {r.evidence.effectiveFrom ?? 'date not stated'})
          </Link>
          {' · '}
          <Link href={r.evidence.archivedUrl} openNewTab>
            {r.evidence.archivedLabel} (archived {String(r.evidence.archivedAt ?? 'date not recorded').slice(0, 10)})
          </Link>
        </Text>
      )}
    </Stack>
  );
};

const stableLabel = (r) => {
  if (r.unchangedSincePrevious === undefined) return '-';
  if (!r.previousSha256) return 'first check';
  return r.unchangedSincePrevious ? 'yes' : 'CHANGED';
};

const App = () => {
  const [result, setResult] = useState(null);
  const [sources, setSources] = useState(null);
  const [checking, setChecking] = useState(false);
  const [dossier, setDossier] = useState(null);
  const [writing, setWriting] = useState(false);
  const [impact, setImpact] = useState(null);
  const [impactRunning, setImpactRunning] = useState(false);

  useEffect(() => {
    invoke('getRecentRequests').then(setResult);
    invoke('getSources').then(setSources);
  }, []);

  const checkSources = async () => {
    setChecking(true);
    setSources(await invoke('checkSources'));
    setChecking(false);
  };

  const runImpact = async () => {
    setImpactRunning(true);
    setImpact(await invoke('runImpactCheck'));
    setImpactRunning(false);
  };

  const impactRows = (impact?.rows ?? []).map((r, i) => ({
    key: `${r.requestKey}-${r.ruleId ?? 'none'}-${i}`,
    cells: [
      { key: 'key', content: r.requestKey },
      { key: 'matched', content: matchedLozenge(r.matched) },
      { key: 'why', content: r.why },
      { key: 'missing', content: r.missingFacts.length ? r.missingFacts.join(', ') : '-' },
      { key: 'rule', content: ruleCell(r) },
    ],
  }));

  const writeDossier = async () => {
    setWriting(true);
    setDossier(await invoke('writeDossier'));
    setWriting(false);
  };

  const rows = (result?.rows ?? []).map((r) => ({
    key: r.key,
    cells: [
      { key: 'key', content: r.key },
      { key: 'summary', content: r.summary },
      { key: 'status', content: r.status },
    ],
  }));

  const sourceRows = (sources?.results ?? []).map((r) => ({
    key: r.sourceId,
    cells: [
      { key: 'source', content: r.sourceId },
      { key: 'status', content: r.httpStatus === null ? `error: ${r.error}` : String(r.httpStatus) },
      { key: 'hash', content: r.sha256 ? r.sha256.slice(0, 12) : '-' },
      { key: 'fetched', content: r.fetchedAt },
      { key: 'stable', content: stableLabel(r) },
    ],
  }));

  const blocked = (sources?.results ?? []).some((r) => r.blocked);

  return (
    <Stack space="space.200">
      <Lozenge appearance="moved">PHASE 0 SPIKE</Lozenge>
      <Heading size="medium">Today's Desk — 5 most recent requests</Heading>
      {result?.error && (
        <SectionMessage appearance="error">
          <Text>{result.error}</Text>
        </SectionMessage>
      )}
      <DynamicTable
        label="Five most recent requests"
        head={requestHead}
        rows={rows}
        isLoading={result === null}
        emptyView={<Text>No requests found in this project.</Text>}
      />

      <Lozenge appearance="new">PHASE 1 PREVIEW</Lozenge>
      <Heading size="small">Rule-change impact check (debug view)</Heading>
      <Text>
        Compares the ARCHIVED SNAPSHOT (15 Sep 2026) with the live official page, then matches each case's recorded facts.
        Cases are SAMPLE DATA. A match means "affected by a rule change — needs counsellor review", never an outcome.
      </Text>
      <Button appearance="primary" onClick={runImpact} isDisabled={impactRunning}>
        Run impact check
      </Button>
      {impact?.error && (
        <SectionMessage appearance="error">
          <Text>{impact.error}</Text>
        </SectionMessage>
      )}
      {impact && !impact.error && (
        <SectionMessage appearance={impact.unconfirmed.length ? 'warning' : 'information'}>
          <Text>
            Pack {impact.packId} v{impact.packVersion}, checked {impact.checkedAt}. Rule changes confirmed on the live page:{' '}
            {impact.changes.length}; unconfirmed: {impact.unconfirmed.length}. Cases: {impact.counts.cases}, needing review:{' '}
            {impact.counts.matched}, cannot tell yet: {impact.counts.unknown}.
          </Text>
          <Text>
            Live source checks:{' '}
            {impact.sources
              .map((s) => `${s.sourceId} ${s.ok ? `OK (HTTP ${s.httpStatus}, ${s.sha256})` : `FAILED (${s.httpStatus ?? 'no HTTP status'}: ${s.error})`}`)
              .join('; ')}
          </Text>
          {impact.unconfirmed.length > 0 && (
            <Text>
              Unconfirmed (not shown as changes): {impact.unconfirmed.map((u) => `${u.ruleId} (${u.evidenceState})`).join(', ')}
            </Text>
          )}
        </SectionMessage>
      )}
      <DynamicTable
        label="Rule-change impact per case (PHASE 1 PREVIEW)"
        head={impactHead}
        rows={impactRows}
        isLoading={impactRunning}
        emptyView={<Text>Press Run impact check.</Text>}
      />

      <Heading size="small">Official sources — AU Student visa (500)</Heading>
      <ButtonGroup label="Official source actions">
        <Button appearance="primary" onClick={checkSources} isDisabled={checking}>
          Check official sources (PHASE 0 SPIKE)
        </Button>
        <Button onClick={writeDossier} isDisabled={writing}>
          Write Confluence dossier (PHASE 0 SPIKE)
        </Button>
      </ButtonGroup>
      {sources?.error && (
        <SectionMessage appearance="error">
          <Text>{sources.error}</Text>
        </SectionMessage>
      )}
      {blocked && (
        <SectionMessage appearance="warning">
          <Text>An official source blocked or challenged the request. Not retried.</Text>
        </SectionMessage>
      )}
      <DynamicTable
        label="Official source checks"
        head={sourceHead}
        rows={sourceRows}
        isLoading={checking || sources === null}
        emptyView={<Text>No source checks yet.</Text>}
      />
      {dossier?.error && (
        <SectionMessage appearance="error">
          <Text>{dossier.error}</Text>
        </SectionMessage>
      )}
      {dossier && !dossier.error && (
        <SectionMessage appearance="success">
          <Text>
            Dossier {dossier.action} — page {dossier.pageId}, version {String(dossier.version)}, sources included:{' '}
            {String(dossier.sourcesIncluded)}
          </Text>
          {dossier.url && (
            <Text>
              <Link href={dossier.url} openNewTab>
                Open dossier page
              </Link>
            </Text>
          )}
        </SectionMessage>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
