import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Box, Heading, Inline, Link, Lozenge, SectionMessage, Spinner, Stack, Text, xcss } from '@forge/react';
import { invoke } from '@forge/bridge';

// Student portal panel: shows ONLY updates a counsellor explicitly published (Approve & publish in Today's Desk).
const card = xcss({ backgroundColor: 'elevation.surface.raised', padding: 'space.250', borderRadius: 'border.radius.200', borderStyle: 'solid', borderWidth: 'border.width', borderColor: 'color.border', boxShadow: 'elevation.shadow.raised' });
const LINK_LINE = /^- (.+?): (https:\/\/\S+)(.*)$/;

// Only official citation URLs become links (security review H1); anything else is shown as plain text.
const Line = ({ line, citations }) => {
  const m = LINK_LINE.exec(line);
  if (!m || !citations.some((c) => c.url === m[2])) return <Text>{line || ' '}</Text>;
  // One link per row, with its checked date underneath, so it stays readable in the narrow portal side column.
  return (
    <Stack space="space.0">
      <Link href={m[2]} openNewTab>{m[1]}</Link>
      {m[3].trim() && <Text size="small" color="color.text.subtle">{m[3].trim()}</Text>}
    </Stack>
  );
};

const Update = ({ u }) => (
  <Box xcss={card}>
    <Stack space="space.100">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Heading as="h4">{u.title}</Heading>
        {u.language !== 'en' && <Lozenge>{u.languageName}</Lozenge>}
        {u.label && <Lozenge>{u.label}</Lozenge>}
      </Inline>
      {u.aiLabel && <SectionMessage appearance="information"><Text>{u.aiLabel}</Text></SectionMessage>}
      <Text color="color.text.subtle">{`Sent by your counsellor on ${String(u.publishedAt).slice(0, 10)}`}</Text>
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

  if (failed) return <SectionMessage appearance="warning"><Text>Updates from your counsellor could not be loaded. Please refresh the page. If it still does not load, contact your counsellor.</Text></SectionMessage>;
  if (result === null) return <Spinner label="Loading updates from your counsellor" />;
  if (!result.visible) return null;
  return (
    <Stack space="space.250">
      <Heading as="h3">Updates from your counsellor</Heading>
      <SectionMessage appearance="information"><Text>{result.disclaimer}</Text></SectionMessage>
      {result.updates.length === 0 && (
        <SectionMessage appearance="information" title="Nothing has been sent to you yet">
          <Stack space="space.100">
            <Text>{result.emptyText}</Text>
            <Text>Your counsellor reads and approves everything you see here. This panel only shows messages about your request. It is not a visa decision and it does not predict one.</Text>
          </Stack>
        </SectionMessage>
      )}
      {result.updates.map((u) => <Update key={u.updateId} u={u} />)}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
