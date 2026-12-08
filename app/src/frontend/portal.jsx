import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Heading, Inline, Link, Lozenge, SectionMessage, Spinner, Stack, Text, xcss } from '@forge/react';
import { invoke } from '@forge/bridge';

// Student portal panel: shows ONLY updates a counsellor explicitly published (Approve & publish in Today's Desk).
const card = xcss({ backgroundColor: 'elevation.surface.sunken', padding: 'space.200', borderRadius: 'border.radius.200' });
const LINK_LINE = /^- (.+?): (https:\/\/\S+)(.*)$/;

// Only official citation URLs become links (security review H1); anything else is shown as plain text.
const Line = ({ line, citations }) => {
  const m = LINK_LINE.exec(line);
  if (!m || !citations.some((c) => c.url === m[2])) return <Text>{line || ' '}</Text>;
  return (
    <Inline space="space.050">
      <Text>-</Text>
      <Link href={m[2]} openNewTab>{m[1]}</Link>
      <Text>{m[3]}</Text>
    </Inline>
  );
};

const Update = ({ u }) => (
  <Box xcss={card}>
    <Stack space="space.100">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Heading as="h4">{u.title}</Heading>
        <Lozenge>{u.languageName}</Lozenge>
        {u.label && <Lozenge appearance="new">{u.label}</Lozenge>}
      </Inline>
      {u.aiLabel && <SectionMessage appearance="information"><Text>{u.aiLabel}</Text></SectionMessage>}
      <Text>{`Published ${String(u.publishedAt).slice(0, 10)}`}</Text>
      {u.text.split('\n').map((line, i) => <Line key={`${u.updateId}-${i}`} line={line} citations={u.citations} />)}
    </Stack>
  </Box>
);

const App = () => {
  const [result, setResult] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    invoke('getCaseView').then(setResult).catch(() => setFailed(true));
  }, []);

  if (failed) return <SectionMessage appearance="warning"><Text>Updates from your counsellor could not be loaded. Please refresh the page.</Text></SectionMessage>;
  if (result === null) return <Spinner label="Loading updates from your counsellor" />;
  if (!result.visible) return null;
  return (
    <Stack space="space.200">
      <Heading as="h3">Updates from your counsellor</Heading>
      {result.updates.length === 0 && <Text>{result.emptyText}</Text>}
      {result.updates.map((u) => <Update key={u.updateId} u={u} />)}
      <Text>{result.disclaimer}</Text>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
