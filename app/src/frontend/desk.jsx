import React, { useEffect, useState } from 'react';
import ForgeReconciler, { DynamicTable, Heading, Lozenge, SectionMessage, Stack, Text } from '@forge/react';
import { invoke } from '@forge/bridge';

const head = {
  cells: [
    { key: 'key', content: 'Key' },
    { key: 'summary', content: 'Summary' },
    { key: 'status', content: 'Status' },
  ],
};

const App = () => {
  const [result, setResult] = useState(null);
  useEffect(() => {
    invoke('getRecentRequests').then(setResult);
  }, []);

  const rows = (result?.rows ?? []).map((r) => ({
    key: r.key,
    cells: [
      { key: 'key', content: r.key },
      { key: 'summary', content: r.summary },
      { key: 'status', content: r.status },
    ],
  }));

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
        head={head}
        rows={rows}
        isLoading={result === null}
        emptyView={<Text>No requests found in this project.</Text>}
      />
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
