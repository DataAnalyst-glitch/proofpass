import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Text } from '@forge/react';
import { invoke } from '@forge/bridge';

const App = () => {
  const [result, setResult] = useState(null);
  useEffect(() => {
    invoke('getCaseView').then(setResult);
  }, []);

  if (result === null) return <Text>Loading…</Text>;
  if (!result.visible) return null;
  return (
    <Text>
      {result.message} — {result.requestKey}
    </Text>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
