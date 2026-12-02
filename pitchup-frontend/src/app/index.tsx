import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { getToken } from '../storage/token';

// Send signed-in users straight to the app, everyone else to login.
export default function Index() {
  const [target, setTarget] = useState<'/home' | '/login' | null>(null);

  useEffect(() => {
    getToken()
      .then((token) => setTarget(token ? '/home' : '/login'))
      .catch(() => setTarget('/login'));
  }, []);

  if (!target) return null;
  return <Redirect href={target} />;
}
