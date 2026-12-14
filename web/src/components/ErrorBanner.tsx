import { ApiError } from '../lib/api';

type ErrorBannerProps = {
  error: unknown;
};

export default function ErrorBanner({ error }: ErrorBannerProps) {
  if (!error) return null;
  const detail =
    error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
  return (
    <div
      className="rounded-lg border border-expense-200 bg-expense-50 px-4 py-3 text-sm text-expense-800"
      role="alert"
    >
      {detail}
    </div>
  );
}
