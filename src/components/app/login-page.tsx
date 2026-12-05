'use client';

import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
} from 'firebase/auth';
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Description,
  Input,
  Label,
  TextField,
  toast,
} from '@heroui/react';
import {
  Clock,
  Eye,
  EyeClosed,
  CircleExclamation,
  PersonPlus,
} from '@gravity-ui/icons';
import { auth } from '@/lib/firebase';
import { createUserProfile } from '@/lib/database-helpers';
import { useI18n } from '@/lib/i18n';
import type { SystemConfig } from '@/lib/database-helpers';

/**
 * Login / Register page — fully rebuilt with HeroUI v3.
 * The primary action button below is a HeroUI <Button>; if HeroUI styles are
 * not applied this button immediately looks unstyled, so it doubles as the
 * setup smoke test.
 */
export function LoginPage({ siteConfig }: { siteConfig: SystemConfig }) {
  const { t, lang, setLang } = useI18n();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [dutyStartTime, setDutyStartTime] = useState('09:00');
  const [dutyHours, setDutyHours] = useState(8);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isRegister) {
        if (!displayName.trim()) {
          setError(t('errNameRequired'));
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await createUserProfile(cred.user.uid, {
          email,
          displayName: displayName.trim(),
          role: 'user',
          createdAt: new Date().toISOString(),
          isActive: true,
          dutyStartTime,
          dutyHours,
          hourlyRate: 0,
          otRate: 0,
        });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string }).code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setError(t('errWrongCredentials'));
      } else if (code === 'auth/email-already-in-use') {
        setError(t('errEmailInUse'));
      } else if (code === 'auth/weak-password') {
        setError(t('errWeakPassword'));
      } else if (code === 'auth/invalid-email') {
        setError(t('errInvalidEmail'));
      } else if (code === 'auth/too-many-requests') {
        setError(t('errTooManyRequests'));
      } else {
        setError(t('errGeneric'));
      }
    }
    setLoading(false);
  };

  const handleForgot = async () => {
    if (!email) {
      setError(t('errEmailRequired'));
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email);
      setError('');
      toast.success(t('resetLinkSent'));
    } catch {
      setError(t('resetLinkError'));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-accent-soft via-background to-background p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl gradient-brand text-accent-foreground shadow-glow">
            {siteConfig.siteLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={siteConfig.siteLogo} alt="Logo" className="h-full w-full object-cover" />
            ) : (
              <Clock className="size-7 text-accent-foreground" />
            )}
          </div>
          <h1 className="text-2xl font-bold text-foreground">{siteConfig.siteTitle || 'Overtime Tracker BD'}</h1>
          <p className="mt-1 text-muted">{siteConfig.siteDescription || 'Overtime calculation system'}</p>
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
            className="mt-3 rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-secondary"
          >
            {lang === 'en' ? 'বাংলা' : 'English'}
          </button>
        </div>

        <Card variant="secondary" className="rounded-2xl glass shadow-xl">
          <CardHeader className="flex-col items-stretch gap-3">
            <div className="flex rounded-xl bg-surface-tertiary p-1">
              <button
                type="button"
                onClick={() => { setIsRegister(false); setError(''); }}
                className={`flex-1 rounded-lg py-2.5 text-sm font-medium transition-all ${
                  !isRegister ? 'bg-surface text-accent shadow-sm' : 'text-muted'
                }`}
              >
                {t('login')}
              </button>
              <button
                type="button"
                onClick={() => { setIsRegister(true); setError(''); }}
                className={`flex-1 rounded-lg py-2.5 text-sm font-medium transition-all ${
                  isRegister ? 'bg-surface text-accent shadow-sm' : 'text-muted'
                }`}
              >
                {t('register')}
              </button>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {isRegister && (
                <>
                  <TextField value={displayName} onChange={setDisplayName} isRequired fullWidth>
                    <Label>{t('name')}</Label>
                    <Input placeholder={t('enterName')} />
                  </TextField>
                  <div className="grid grid-cols-2 gap-3">
                    <TextField value={dutyStartTime} onChange={setDutyStartTime} fullWidth>
                      <Label>{t('dutyStart')}</Label>
                      <Input type="time" />
                    </TextField>
                    <TextField value={String(dutyHours)} onChange={(v) => setDutyHours(parseInt(v) || 8)} fullWidth>
                      <Label>{t('dutyHours')}</Label>
                      <Input type="number" min={1} max={24} className="text-center" />
                    </TextField>
                  </div>
                </>
              )}

              <TextField value={email} onChange={setEmail} isRequired fullWidth>
                <Label>{t('email')}</Label>
                <Input type="email" placeholder="example@email.com" autoComplete="email" />
              </TextField>

              <TextField value={password} onChange={setPassword} isRequired fullWidth>
                <Label>{t('password')}</Label>
                <div className="relative w-full">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    minLength={6}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted transition-colors hover:text-foreground"
                    aria-label="toggle password"
                  >
                    {showPassword ? <EyeClosed className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                <Description className="text-xs">{isRegister ? t('atLeast6') : undefined}</Description>
              </TextField>

              {error && (
                <div className="flex items-center gap-2 rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">
                  <CircleExclamation className="size-4 shrink-0" />
                  {error}
                </div>
              )}

              <div className="text-right">
                <button
                  type="button"
                  onClick={handleForgot}
                  className="text-xs font-medium text-link transition-colors hover:underline"
                >
                  {t('forgotPassword')}
                </button>
              </div>

              {/* Smoke-test button: this is a HeroUI <Button> — its primary
                  variant styling proves @heroui/styles is loaded. */}
              <Button type="submit" fullWidth isPending={loading} isDisabled={loading} className="gradient-brand shadow-md shadow-accent/30">
                {isRegister ? (
                  <>
                    <PersonPlus className="size-4" />
                    {t('registerBtn')}
                  </>
                ) : (
                  t('loginBtn')
                )}
              </Button>
            </form>
          </CardContent>
          <CardFooter className="justify-center">
            <p className="text-center text-xs text-muted">{siteConfig.siteFooter}</p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
