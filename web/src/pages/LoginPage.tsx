import { FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ApiError } from '../lib/api';
import { useAuth } from '../auth/AuthContext';
import { WalletIcon } from '../components/icons';
import { Button, Field, Input } from '../components/ui';

export default function LoginPage() {
  const { user, isLoading, login, register } = useAuth();
  const navigate = useNavigate();
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isLoading) {
    return null;
  }
  if (user) {
    return <Navigate to="/" replace />;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (isRegistering && password.length < 12) {
      setError('Password must be at least 12 characters.');
      return;
    }
    setIsSubmitting(true);
    try {
      if (isRegistering) {
        await register({ email, password, displayName });
      } else {
        await login({ email, password });
      }
      navigate('/', { replace: true });
    } catch (submissionError) {
      setError(
        submissionError instanceof ApiError ? submissionError.message : 'Unable to sign you in.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-slate-50 to-brand-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm">
            <WalletIcon className="h-6 w-6" />
          </span>
          <span className="text-xl font-semibold tracking-tight">Expense Tracker</span>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xl shadow-brand-900/5">
          <h1 className="text-2xl font-semibold tracking-tight">
            {isRegistering ? 'Create your account' : 'Sign in'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isRegistering ? 'Start tracking your expenses.' : 'Welcome back to Expense Tracker.'}
          </p>
          <form className="mt-6 space-y-4" onSubmit={submit}>
            {isRegistering && (
              <Field label="Display name">
                <Input
                  required
                  autoComplete="name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                />
              </Field>
            )}
            <Field label="Email">
              <Input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            <Field label="Password">
              <Input
                required
                type="password"
                autoComplete={isRegistering ? 'new-password' : 'current-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            {isRegistering && <p className="text-xs text-slate-500">Use at least 12 characters.</p>}
            {error && (
              <p
                className="rounded-lg border border-expense-200 bg-expense-50 px-3 py-2 text-sm text-expense-800"
                role="alert"
              >
                {error}
              </p>
            )}
            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'}
            </Button>
          </form>
          <button
            type="button"
            className="mt-5 w-full text-center text-sm font-medium text-brand-700 hover:text-brand-800"
            onClick={() => {
              setIsRegistering(!isRegistering);
              setError('');
            }}
          >
            {isRegistering ? 'Already have an account? Sign in' : 'Need an account? Register'}
          </button>
        </div>
      </div>
    </div>
  );
}
