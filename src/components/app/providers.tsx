'use client';

import React from 'react';
import { Toast } from '@heroui/react';

/**
 * Client-side providers for the app.
 *
 * HeroUI v3 does NOT require a global Provider for components, but the
 * Toast system needs a <Toast.Provider> mounted once near the root so
 * `toast.success(...)`, `toast.danger(...)` etc. work from anywhere.
 *
 * Important: the Provider is rendered as a SIBLING of the app, not as a
 * wrapper. HeroUI's `toast()` function talks to the Provider through the
 * module-level ToastQueue (not React context), so wrapping is unnecessary —
 * and wrapping it around the app blanks the SSR output.
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toast.Provider placement="top end" />
    </>
  );
}
