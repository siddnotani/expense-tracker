import { ApiError } from '../lib/api';

type ErrorBannerProps = {
  error?: unknown;
  message?: string;
};

export default function ErrorBanner({ error, message }: ErrorBannerProps) {
  if (!error && !message) return null;
  const detail =
    message ||
    (error instanceof ApiError ? error.message : 'Something went wrong. Please try again.');
  return (
    <div
      className="rounded-lg border border-expense-200 bg-expense-50 px-4 py-3 text-sm text-expense-800"
      role="alert"
    >
      {detail}
    </div>
  );
}
