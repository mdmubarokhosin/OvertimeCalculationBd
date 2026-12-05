'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Dark-mode hook (Feature #15).
 * The `.dark` class on <html> is set by the blocking init script in
 * layout.tsx BEFORE React hydrates, so the first paint is already correct.
 * This hook reads that initial value and keeps it in sync afterwards.
 */
export function useDarkMode(): [boolean, (v: boolean) => void] {
  const [dark, setDarkState] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });

  const setDark = useCallback((v: boolean) => {
    setDarkState(v);
    try {
      localStorage.setItem('ot-dark-mode', String(v));
    } catch {
      /* private mode — ignore */
    }
    document.documentElement.classList.toggle('dark', v);
  }, []);

  // Follow OS preference only when the user has not chosen explicitly.
  useEffect(() => {
    try {
      if (localStorage.getItem('ot-dark-mode') !== null) return;
    } catch {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [setDark]);

  return [dark, setDark];
}
