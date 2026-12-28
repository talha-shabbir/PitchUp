import { useSyncExternalStore } from 'react';

// How many challenges wait for the captain's answer. Home and Matches load the
// challenges; the tab bar, which loads nothing itself, shows the number.

let count = 0;
const listeners = new Set<() => void>();

export function setWaitingChallenges(n: number) {
  if (n === count) return;
  count = n;
  listeners.forEach((tell) => tell());
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

export const useWaitingChallenges = () => useSyncExternalStore(subscribe, () => count, () => count);
