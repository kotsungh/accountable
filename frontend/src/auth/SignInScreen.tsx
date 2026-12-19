import { useEffect, useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '../components/Button';
import { Field, fieldAria } from '../components/Field';
import { Logo } from '../components/Logo';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { signIn, type EndReason, type SignInResult } from './session';
import './sign-in.css';

type Values = { email: string; password: string };

const ENDED: Record<Exclude<EndReason, null>, string> = {
  'signed-out': "You've signed out.",
  ended: 'Your session has ended. Sign in again.',
};

const FAILED: Record<Exclude<SignInResult, 'signed-in'>, string> = {
  'wrong-password': "That email and password don't match an account.",
  unreachable: "Can't reach the sign-in service. Check your internet connection and try again.",
};

/** Shown in place of every page until there's a session. Signing in opens the page asked for. */
export function SignInScreen({ reason }: { reason: EndReason }) {
  useDocumentTitle('Sign in');
  const id = useId();
  const [failure, setFailure] = useState<keyof typeof FAILED | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ defaultValues: { email: '', password: '' } });

  useEffect(() => setFocus('email'), [setFocus]);

  const submit = handleSubmit(async ({ email, password }) => {
    setFailure(null);
    const result = await signIn(email.trim(), password);
    if (result === 'signed-in') return;
    setFailure(result);
    if (result === 'wrong-password') {
      setValue('password', '');
      setFocus('password');
    }
  });

  const emailId = `${id}-email`;
  const passwordId = `${id}-password`;
  return (
    <div className="sign-in">
      <header className="topbar">
        <span className="topbar__brand">
          <Logo />
          Accountable
        </span>
      </header>
      <main id="main" className="sign-in__page">
        <form
          className="sign-in__panel"
          onSubmit={submit}
          noValidate
          aria-labelledby="page-heading"
        >
          <h1 id="page-heading" className="sign-in__heading" tabIndex={-1}>
            Sign in
          </h1>
          <p className="sign-in__tagline">Your team's customers and sales, in one place.</p>
          {reason && !failure && <p className="sign-in__note">{ENDED[reason]}</p>}
          <Field id={emailId} label="Email" error={errors.email?.message}>
            <input
              type="email"
              autoComplete="username"
              {...fieldAria(emailId, errors.email?.message)}
              {...register('email', {
                validate: (value) => value.trim() !== '' || 'Enter your email',
              })}
            />
          </Field>
          <Field id={passwordId} label="Password" error={errors.password?.message}>
            <input
              type="password"
              autoComplete="current-password"
              {...fieldAria(passwordId, errors.password?.message)}
              {...register('password', { required: 'Enter your password' })}
            />
          </Field>
          {failure && (
            <p className="sign-in__failure" role="alert">
              {FAILED[failure]}
            </p>
          )}
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </Button>
          <p className="sign-in__help">
            Accounts are set up by whoever runs Accountable. Ask them if you can't sign in.
          </p>
        </form>
      </main>
    </div>
  );
}
