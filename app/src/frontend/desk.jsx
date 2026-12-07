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

  useEffect(() => {
    invoke('getRecentRequests').then(setResult);
    invoke('getSources').then(setSources);
  }, []);

  const checkSources = async () => {
    setChecking(true);
    setSources(await invoke('checkSources'));
    setChecking(false);
  };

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
