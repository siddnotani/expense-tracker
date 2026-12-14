import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import ErrorBanner from '../components/ErrorBanner';
import { ArchiveIcon, BudgetsIcon, PlusIcon } from '../components/icons';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  ProgressBar,
  SkeletonRows,
} from '../components/ui';
import {
  Budget,
  Category,
  currentMonth,
  formatMonth,
  createCategory as createCategoryRequest,
  createDefaultCategories,
  copyBudgets,
  getBudgetProgress,
  listBudgets,
  listCategories,
  updateCategory as updateCategoryRequest,
  upsertBudget,
} from '../lib/api';
import { budgetPercent, budgetStatus } from '../lib/budget';
import { formatMinor, minorToMajorInput, parseMajorToMinor } from '../lib/money';

export default function BudgetsPage() {
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState(currentMonth);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('#64748b');
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => listCategories(),
  });
  const budgets = useQuery({
    queryKey: ['budgets', period],
    queryFn: () => listBudgets(period),
  });
  const progress = useQuery({
    queryKey: ['budget-progress', period],
    queryFn: () => getBudgetProgress(period),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['categories'] });
    void queryClient.invalidateQueries({ queryKey: ['budgets'] });
    void queryClient.invalidateQueries({ queryKey: ['budget-progress'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const createCategory = useMutation({
    mutationFn: () => createCategoryRequest({ name: newName, color: newColor }),
    onSuccess: () => {
      setNewName('');
      refresh();
    },
  });
  const defaults = useMutation({
    mutationFn: createDefaultCategories,
    onSuccess: refresh,
  });
  const updateCategory = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: { name?: string; color?: string; archived?: boolean };
    }) => updateCategoryRequest(id, body),
    onSuccess: refresh,
  });
  const updateBudget = useMutation({
    mutationFn: (body: { categoryId: string; amountMinor: number }) =>
      upsertBudget({ ...body, period }),
    onSuccess: refresh,
  });
  const copyLastMonth = useMutation({
    mutationFn: () => {
      const date = new Date(`${period}-01T00:00:00`);
      date.setMonth(date.getMonth() - 1);
      return copyBudgets({ fromPeriod: formatMonth(date), toPeriod: period });
    },
    onSuccess: refresh,
  });

  const budgetByCategory = new Map(
    (budgets.data ?? []).map((budget) => [budget.categoryId, budget]),
  );
  const spentByCategory = new Map(
    (progress.data?.categories ?? []).map((category) => [category.categoryId, category.spentMinor]),
  );
  const totalBudgeted = (budgets.data ?? []).reduce((sum, budget) => sum + budget.amountMinor, 0);
  const totalSpent = (progress.data?.categories ?? []).reduce(
    (sum, category) => sum + category.spentMinor,
    0,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Budgets"
        description="Plan monthly spending by category."
        actions={
          <>
            <Field label="Month">
              <Input
                type="month"
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
              />
            </Field>
            <Button
              variant="secondary"
              disabled={copyLastMonth.isPending}
              onClick={() => copyLastMonth.mutate()}
            >
              Copy last month
            </Button>
          </>
        }
      />
      <ErrorBanner
        error={
          categories.error ??
          budgets.error ??
          progress.error ??
          createCategory.error ??
          defaults.error ??
          updateCategory.error ??
          updateBudget.error ??
          copyLastMonth.error
        }
      />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <h3 className="font-semibold">Monthly plan</h3>
          {(categories.data?.length ?? 0) > 0 && (
            <div className="w-full max-w-xs">
              <div className="tabular mb-1.5 text-right text-sm text-slate-600">
                <span className="font-semibold text-slate-900">
                  {formatMinor(totalSpent, 'USD')}
                </span>{' '}
                spent / {formatMinor(totalBudgeted, 'USD')} budgeted
              </div>
              <ProgressBar
                percent={budgetPercent(totalSpent, totalBudgeted)}
                status={budgetStatus(totalSpent, totalBudgeted)}
              />
            </div>
          )}
        </div>
        {categories.isLoading || budgets.isLoading ? (
          <SkeletonRows rows={4} />
        ) : categories.data?.length === 0 ? (
          <EmptyState
            icon={<BudgetsIcon />}
            title="You have no categories yet"
            description="Create the default set to start budgeting, or add your own below."
            action={
              <Button disabled={defaults.isPending} onClick={() => defaults.mutate()}>
                Create default categories
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-slate-100 px-6">
            {(categories.data ?? []).map((category) => (
              <BudgetRow
                key={category.id}
                category={category}
                budget={budgetByCategory.get(category.id)}
                spent={spentByCategory.get(category.id) ?? 0}
                onBudgetChange={(amountMinor) =>
                  updateBudget.mutate({ categoryId: category.id, amountMinor })
                }
                onUpdate={(body) => updateCategory.mutate({ id: category.id, body })}
              />
            ))}
          </div>
        )}
      </Card>

      <Card className="p-6">
        <h3 className="font-semibold">Add a category</h3>
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (newName.trim()) createCategory.mutate();
          }}
        >
          <Field label="Name" className="min-w-56 flex-1 sm:flex-none">
            <Input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Category name"
            />
          </Field>
          <Field label="Color">
            <input
              type="color"
              value={newColor}
              onChange={(event) => setNewColor(event.target.value)}
              className="block h-[38px] w-14 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
            />
          </Field>
          <Button type="submit" disabled={createCategory.isPending}>
            <PlusIcon className="h-4 w-4" />
            Add category
          </Button>
        </form>
      </Card>
    </div>
  );
}

function BudgetRow({
  category,
  budget,
  spent,
  onBudgetChange,
  onUpdate,
}: {
  category: Category;
  budget?: Budget;
  spent: number;
  onBudgetChange: (amountMinor: number) => void;
  onUpdate: (body: { name?: string; color?: string; archived?: boolean }) => void;
}) {
  const [amount, setAmount] = useState(minorToMajorInput(budget?.amountMinor ?? 0));
  const [name, setName] = useState(category.name);
  const budgeted = budget?.amountMinor ?? 0;
  useEffect(() => {
    setAmount(minorToMajorInput(budgeted));
  }, [budgeted]);
  const status = budgetStatus(spent, budgeted);
  return (
    <div className="space-y-3 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-48 items-center gap-2">
          <input
            type="color"
            value={category.color ?? '#64748b'}
            onChange={(event) => onUpdate({ color: event.target.value })}
            className="h-7 w-7 shrink-0 cursor-pointer rounded-full border border-slate-200 bg-white p-0.5"
            aria-label={`Color for ${category.name}`}
          />
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => name.trim() && name !== category.name && onUpdate({ name: name.trim() })}
            aria-label={`Name for ${category.name}`}
            className="min-w-0 rounded-lg border border-transparent px-2 py-1 font-medium hover:border-slate-300 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
          <Button size="sm" variant="ghost" onClick={() => onUpdate({ archived: true })}>
            <ArchiveIcon className="h-4 w-4" />
            Archive
          </Button>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Budget
          <Input
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            onBlur={() => {
              try {
                const next = parseMajorToMinor(amount);
                if (next !== budgeted) onBudgetChange(next);
              } catch {
                setAmount(minorToMajorInput(budgeted));
              }
            }}
            className="tabular w-28 py-1 text-right"
            inputMode="decimal"
            aria-label={`Budget for ${category.name}`}
          />
        </label>
      </div>
      <div>
        <div className="tabular mb-1.5 flex items-center justify-between text-xs text-slate-500">
          <span>{formatMinor(spent, 'USD')} spent</span>
          {status === 'over' ? (
            <Badge tone="expense">Over budget</Badge>
          ) : (
            <span className={status === 'warning' ? 'font-medium text-warning-700' : ''}>
              {formatMinor(Math.max(budgeted - spent, 0), 'USD')} remaining
            </span>
          )}
        </div>
        <ProgressBar percent={budgetPercent(spent, budgeted)} status={status} />
      </div>
    </div>
  );
}
