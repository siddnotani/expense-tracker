import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, type FormEvent } from 'react';
import ErrorBanner from '../components/ErrorBanner';
import { PencilIcon, PlusIcon, TransactionsIcon, TrashIcon } from '../components/icons';
import {
  Badge,
  Button,
  Card,
  ColorDot,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonRows,
} from '../components/ui';
import {
  createTransaction,
  deleteTransaction,
  listAccounts,
  listCategories,
  listTransactions,
  queryKeys,
  getTransactionSummary,
  updateTransaction,
  type Direction,
  type Transaction,
  type TransactionFilters,
} from '../lib/api';
import { formatMinor, minorToMajorInput, parseMajorToMinor, signedMinor } from '../lib/money';

const initialFilters: TransactionFilters = {
  from: '',
  to: '',
  accountId: '',
  categoryId: '',
  direction: '',
  page: 0,
  size: 50,
};

const today = () => new Date().toISOString().slice(0, 10);

type FormState = {
  accountId: string;
  categoryId: string;
  direction: Direction;
  amount: string;
  currency: string;
  occurredOn: string;
  description: string;
};

const emptyForm = (): FormState => ({
  accountId: '',
  categoryId: '',
  direction: 'EXPENSE',
  amount: '',
  currency: 'USD',
  occurredOn: today(),
  description: '',
});

export default function TransactionsPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState(initialFilters);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const accounts = useQuery({
    queryKey: queryKeys.accounts(false),
    queryFn: () => listAccounts(false),
  });
  const transactions = useQuery({
    queryKey: queryKeys.transactions(filters),
    queryFn: () => listTransactions(filters),
  });
  const summaryRange = { from: filters.from, to: filters.to };
  const summary = useQuery({
    queryKey: queryKeys.transactionSummary(summaryRange),
    queryFn: () => getTransactionSummary(summaryRange),
  });
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => listCategories() });
  const categoriesById = useMemo(
    () => new Map(categories.data?.map((category) => [category.id, category])),
    [categories.data],
  );
  const accountNames = useMemo(
    () => new Map(accounts.data?.map((account) => [account.id, account.name])),
    [accounts.data],
  );
  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['transactions'] });
    void queryClient.invalidateQueries({ queryKey: ['accounts'] });
    void queryClient.invalidateQueries({ queryKey: ['transactionSummary'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['budget-progress'] });
  };
  const save = useMutation({
    mutationFn: (input: { id?: string; transaction: ReturnType<typeof toInput> }) =>
      input.id
        ? updateTransaction(input.id, input.transaction)
        : createTransaction(input.transaction),
    onSuccess: () => {
      setForm(emptyForm());
      setEditingId(null);
      setFormError('');
      setIsFormOpen(false);
      invalidateAll();
    },
  });
  const remove = useMutation({
    mutationFn: deleteTransaction,
    onSuccess: invalidateAll,
  });

  function toInput(): {
    accountId: string;
    categoryId?: string;
    direction: Direction;
    amountMinor: number;
    currency: string;
    occurredOn: string;
    description: string;
  } {
    return {
      accountId: form.accountId,
      categoryId: form.categoryId || undefined,
      direction: form.direction,
      amountMinor: parseMajorToMinor(form.amount),
      currency: form.currency.toUpperCase(),
      occurredOn: form.occurredOn,
      description: form.description,
    };
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingId(null);
    setForm(emptyForm());
    setFormError('');
    save.reset();
  }

  function startAdd() {
    setEditingId(null);
    setForm(emptyForm());
    setFormError('');
    setIsFormOpen(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    try {
      save.mutate({ id: editingId ?? undefined, transaction: toInput() });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Enter a valid amount.');
    }
  }

  function startEdit(transaction: Transaction) {
    setEditingId(transaction.id);
    setForm({
      accountId: transaction.accountId,
      categoryId: transaction.categoryId ?? '',
      direction: transaction.direction,
      amount: minorToMajorInput(transaction.amountMinor),
      currency: transaction.currency,
      occurredOn: transaction.occurredOn,
      description: transaction.description,
    });
    setFormError('');
    setIsFormOpen(true);
  }

  function updateFilter<K extends keyof TransactionFilters>(key: K, value: TransactionFilters[K]) {
    setFilters((current) => ({
      ...current,
      [key]: value,
      page: key === 'page' ? (value as number) : 0,
    }));
  }

  const totals: { label: string; value: number; tone: string }[] = [
    { label: 'Expenses', value: summary.data?.totalExpenseMinor ?? 0, tone: 'text-expense-700' },
    { label: 'Income', value: summary.data?.totalIncomeMinor ?? 0, tone: 'text-income-700' },
    {
      label: 'Net',
      value: summary.data?.netMinor ?? 0,
      tone: (summary.data?.netMinor ?? 0) < 0 ? 'text-expense-700' : 'text-income-700',
    },
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        title="Transactions"
        description="Track income and expenses in one place."
        actions={
          <Button onClick={startAdd}>
            <PlusIcon className="h-4 w-4" />
            Add transaction
          </Button>
        }
      />
      <ErrorBanner error={transactions.error ?? summary.error ?? accounts.error ?? remove.error} />

      <div className="grid gap-4 sm:grid-cols-3">
        {totals.map(({ label, value, tone }) => (
          <Card className="p-5" key={label}>
            <p className="text-sm text-slate-500">{label}</p>
            <p className={`tabular mt-1 text-2xl font-semibold ${tone}`}>
              {formatMinor(value, 'USD')}
            </p>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="From">
            <Input
              type="date"
              value={filters.from}
              onChange={(event) => updateFilter('from', event.target.value)}
            />
          </Field>
          <Field label="To">
            <Input
              type="date"
              value={filters.to}
              onChange={(event) => updateFilter('to', event.target.value)}
            />
          </Field>
          <Field label="Account">
            <Select
              value={filters.accountId}
              onChange={(event) => updateFilter('accountId', event.target.value)}
            >
              <option value="">All accounts</option>
              {accounts.data?.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Direction">
            <Select
              value={filters.direction}
              onChange={(event) => updateFilter('direction', event.target.value)}
            >
              <option value="">All directions</option>
              <option value="EXPENSE">Expenses</option>
              <option value="INCOME">Income</option>
            </Select>
          </Field>
          <Field label="Category">
            <Select
              value={filters.categoryId}
              onChange={(event) => updateFilter('categoryId', event.target.value)}
            >
              <option value="">All categories</option>
              {categories.data?.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {transactions.isLoading ? (
          <SkeletonRows rows={5} />
        ) : transactions.data?.items.length === 0 ? (
          <EmptyState
            icon={<TransactionsIcon />}
            title="No transactions match these filters"
            description="Add a transaction or widen the filters above."
            action={<Button onClick={startAdd}>Add transaction</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Description</th>
                  <th className="px-5 py-3 font-medium">Account</th>
                  <th className="px-5 py-3 font-medium">Category</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.data?.items.map((transaction) => {
                  const category = transaction.categoryId
                    ? categoriesById.get(transaction.categoryId)
                    : undefined;
                  const isIncome = transaction.direction === 'INCOME';
                  return (
                    <tr key={transaction.id} className="hover:bg-slate-50/70">
                      <td className="tabular whitespace-nowrap px-5 py-3 text-slate-600">
                        {transaction.occurredOn}
                      </td>
                      <td className="px-5 py-3 font-medium">{transaction.description}</td>
                      <td className="px-5 py-3 text-slate-600">
                        {accountNames.get(transaction.accountId) ?? 'Unknown'}
                      </td>
                      <td className="px-5 py-3">
                        {transaction.categoryId ? (
                          <Badge>
                            <ColorDot color={category?.color} />
                            {category?.name ?? 'Archived category'}
                          </Badge>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td
                        className={`tabular whitespace-nowrap px-5 py-3 text-right font-semibold ${
                          isIncome ? 'text-income-700' : 'text-expense-700'
                        }`}
                      >
                        {isIncome ? '+' : ''}
                        {formatMinor(
                          signedMinor(transaction.direction, transaction.amountMinor),
                          transaction.currency,
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Edit ${transaction.description}`}
                          onClick={() => startEdit(transaction)}
                        >
                          <PencilIcon className="h-4 w-4" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          aria-label={`Delete ${transaction.description}`}
                          onClick={() => {
                            if (window.confirm('Delete this transaction?'))
                              remove.mutate(transaction.id);
                          }}
                        >
                          <TrashIcon className="h-4 w-4" />
                          Delete
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 text-sm text-slate-600">
          <span>{transactions.data?.total ?? 0} total transactions</span>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2">
              Page size
              <Select
                className="w-20 py-1"
                value={filters.size}
                onChange={(event) => updateFilter('size', Number(event.target.value))}
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </Select>
            </label>
            <Button
              size="sm"
              variant="secondary"
              disabled={filters.page === 0}
              onClick={() => updateFilter('page', filters.page - 1)}
            >
              Previous
            </Button>
            <span>Page {filters.page + 1}</span>
            <Button
              size="sm"
              variant="secondary"
              disabled={
                !transactions.data || (filters.page + 1) * filters.size >= transactions.data.total
              }
              onClick={() => updateFilter('page', filters.page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        open={isFormOpen}
        title={editingId ? 'Edit transaction' : 'Add transaction'}
        onClose={closeForm}
      >
        <form className="space-y-4" onSubmit={submit}>
          <ErrorBanner error={formError ? new Error(formError) : save.error} />
          <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1" role="group">
            {(['EXPENSE', 'INCOME'] as const).map((direction) => (
              <button
                key={direction}
                type="button"
                aria-pressed={form.direction === direction}
                onClick={() => setForm({ ...form, direction })}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                  form.direction === direction
                    ? direction === 'INCOME'
                      ? 'bg-white text-income-700 shadow-sm'
                      : 'bg-white text-expense-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {direction === 'INCOME' ? 'Income' : 'Expense'}
              </button>
            ))}
          </div>
          <Field label="Description">
            <Input
              required
              autoFocus
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount">
              <Input
                inputMode="decimal"
                placeholder="0.00"
                required
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: event.target.value })}
              />
            </Field>
            <Field label="Currency">
              <Input
                className="uppercase"
                maxLength={3}
                required
                value={form.currency}
                onChange={(event) => setForm({ ...form, currency: event.target.value })}
              />
            </Field>
            <Field label="Account">
              <Select
                required
                value={form.accountId}
                onChange={(event) => setForm({ ...form, accountId: event.target.value })}
              >
                <option value="">Choose an account</option>
                {accounts.data?.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Category">
              <Select
                value={form.categoryId}
                onChange={(event) => setForm({ ...form, categoryId: event.target.value })}
              >
                <option value="">Uncategorised</option>
                {form.categoryId && !categoriesById.has(form.categoryId) && (
                  <option value={form.categoryId}>Archived category</option>
                )}
                {categories.data?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Date">
            <Input
              required
              type="date"
              value={form.occurredOn}
              onChange={(event) => setForm({ ...form, occurredOn: event.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={closeForm}>
              Cancel
            </Button>
            <Button disabled={save.isPending} type="submit">
              {save.isPending ? 'Saving…' : editingId ? 'Save changes' : 'Add transaction'}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
