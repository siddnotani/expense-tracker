import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import ErrorBanner from '../components/ErrorBanner';
import { ArrowDownIcon, ArrowUpIcon, ScaleIcon, WalletIcon } from '../components/icons';
import {
  Badge,
  Card,
  ColorDot,
  EmptyState,
  PageHeader,
  ProgressBar,
  Skeleton,
} from '../components/ui';
import { currentMonth, getDashboard, listCategories } from '../lib/api';
import { budgetPercent, budgetStatus, chartColor } from '../lib/budget';
import { formatMinor } from '../lib/money';

function periodLabel(period: string): string {
  return new Date(`${period}-01T00:00:00`).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export default function DashboardPage() {
  const period = currentMonth();
  const dashboard = useQuery({
    queryKey: ['dashboard', period],
    queryFn: () => getDashboard(period),
  });
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => listCategories() });
  const header = (
    <PageHeader title="Dashboard" description={`Your overview for ${periodLabel(period)}.`} />
  );

  if (dashboard.isLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading your dashboard">
        {header}
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }
  if (dashboard.isError || !dashboard.data) {
    return (
      <div className="space-y-6">
        {header}
        <ErrorBanner error={new Error("We couldn't load your dashboard. Please try again.")} />
      </div>
    );
  }
  const data = dashboard.data;
  const brandNew =
    data.totalSpentMinor === 0 &&
    data.totalIncomeMinor === 0 &&
    data.budgetProgress.categories.length === 0;
  const colorById = new Map(
    (categories.data ?? []).map((category) => [category.id, category.color]),
  );
  const slices = data.topCategories.map((category, index) => ({
    key: `${category.categoryId ?? 'null'}-${category.categoryName}`,
    name: category.categoryName,
    value: category.spentMinor,
    color: chartColor(index, category.categoryId ? colorById.get(category.categoryId) : null),
  }));

  return (
    <div className="space-y-6">
      {header}
      {brandNew ? (
        <Card className="border-dashed">
          <EmptyState
            icon={<WalletIcon />}
            title="Welcome to your expense tracker"
            description="Start by creating an account, adding transactions, and setting budgets so your dashboard can show your progress."
            action={
              <Link
                to="/accounts"
                className="inline-flex rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
              >
                Create an account
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Metric
              label="Spent"
              value={formatMinor(data.totalSpentMinor, 'USD')}
              icon={<ArrowDownIcon />}
              iconClass="bg-expense-50 text-expense-600"
            />
            <Metric
              label="Income"
              value={formatMinor(data.totalIncomeMinor, 'USD')}
              icon={<ArrowUpIcon />}
              iconClass="bg-income-50 text-income-600"
            />
            <Metric
              label="Net"
              value={formatMinor(data.netMinor, 'USD')}
              icon={<ScaleIcon />}
              iconClass="bg-brand-50 text-brand-600"
              valueClass={data.netMinor < 0 ? 'text-expense-700' : 'text-income-700'}
            />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <h3 className="font-semibold">Spending by category</h3>
              {slices.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No spending this month.</p>
              ) : (
                <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
                  <div className="relative h-48 w-48 shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={slices}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="68%"
                          outerRadius="100%"
                          paddingAngle={slices.length > 1 ? 2 : 0}
                          stroke="none"
                        >
                          {slices.map((slice) => (
                            <Cell key={slice.key} fill={slice.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value) => formatMinor(Number(value), 'USD')} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-xs text-slate-500">Total spent</span>
                      <span className="tabular text-lg font-semibold">
                        {formatMinor(data.totalSpentMinor, 'USD')}
                      </span>
                    </div>
                  </div>
                  <ul className="w-full min-w-0 space-y-2.5 text-sm">
                    {slices.map((slice) => (
                      <li key={slice.key} className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2">
                          <ColorDot color={slice.color} />
                          <span className="truncate">{slice.name}</span>
                        </span>
                        <span className="tabular shrink-0 text-slate-600">
                          {formatMinor(slice.value, 'USD')}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
            <Card className="p-6">
              <h3 className="font-semibold">Budget progress</h3>
              <div className="mt-4 space-y-4">
                {data.budgetProgress.categories.length === 0 ? (
                  <p className="text-sm text-slate-500">No budgets or spending categories yet.</p>
                ) : (
                  data.budgetProgress.categories.map((category) => {
                    const status = category.overBudget
                      ? 'over'
                      : budgetStatus(category.spentMinor, category.budgetedMinor);
                    return (
                      <div key={`${category.categoryId ?? 'null'}-${category.categoryName}`}>
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                          <span className="truncate font-medium">{category.categoryName}</span>
                          {status === 'over' ? (
                            <Badge tone="expense">Over budget</Badge>
                          ) : (
                            <span
                              className={`tabular shrink-0 ${status === 'warning' ? 'font-medium text-warning-700' : 'text-slate-600'}`}
                            >
                              {formatMinor(category.remainingMinor, 'USD')} left
                            </span>
                          )}
                        </div>
                        <ProgressBar
                          percent={budgetPercent(category.spentMinor, category.budgetedMinor)}
                          status={status}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function Metric({
  label,
  value,
  icon,
  iconClass,
  valueClass = '',
}: {
  label: string;
  value: string;
  icon: ReactNode;
  iconClass: string;
  valueClass?: string;
}) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className={`tabular mt-0.5 truncate text-2xl font-semibold ${valueClass}`}>{value}</p>
      </div>
    </Card>
  );
}
