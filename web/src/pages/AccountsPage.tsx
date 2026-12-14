import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import ErrorBanner from '../components/ErrorBanner';
import { AccountsIcon, ArchiveIcon, PencilIcon, PlusIcon } from '../components/icons';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  SkeletonRows,
} from '../components/ui';
import {
  createAccount,
  listAccounts,
  queryKeys,
  updateAccount,
  type AccountType,
} from '../lib/api';
import { formatMinor, parseMajorToMinor } from '../lib/money';

const accountTypeLabels: Record<AccountType, string> = {
  CHECKING: 'Checking',
  SAVINGS: 'Savings',
  CREDIT_CARD: 'Credit card',
  CASH: 'Cash',
};

export default function AccountsPage() {
  const queryClient = useQueryClient();
  const [includeArchived, setIncludeArchived] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('CHECKING');
  const [currency, setCurrency] = useState('USD');
  const [openingBalance, setOpeningBalance] = useState('');
  const [formError, setFormError] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [rename, setRename] = useState('');

  const accounts = useQuery({
    queryKey: queryKeys.accounts(includeArchived),
    queryFn: () => listAccounts(includeArchived),
  });
  const invalidateAccounts = () => {
    void queryClient.invalidateQueries({ queryKey: ['accounts'] });
    void queryClient.invalidateQueries({ queryKey: ['transactionSummary'] });
  };
  const create = useMutation({
    mutationFn: createAccount,
    onSuccess: () => {
      setName('');
      setOpeningBalance('');
      setFormError('');
      setIsAdding(false);
      invalidateAccounts();
    },
  });
  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { name?: string; archived?: boolean } }) =>
      updateAccount(id, patch),
    onSuccess: () => {
      setRenamingId(null);
      invalidateAccounts();
    },
  });

  function closeAdd() {
    setIsAdding(false);
    setFormError('');
    create.reset();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    try {
      create.mutate({
        name,
        type,
        currency: currency.toUpperCase(),
        openingBalanceMinor: openingBalance ? parseMajorToMinor(openingBalance) : 0,
      });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Enter a valid opening balance.');
    }
  }

  function submitRename(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    if (rename.trim()) update.mutate({ id, patch: { name: rename.trim() } });
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Accounts"
        description="Manage your accounts and balances."
        actions={
          <Button onClick={() => setIsAdding(true)}>
            <PlusIcon className="h-4 w-4" />
            Add account
          </Button>
        }
      />
      <ErrorBanner error={accounts.error ?? update.error} />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <h3 className="font-semibold">Your accounts</h3>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              checked={includeArchived}
              onChange={(event) => setIncludeArchived(event.target.checked)}
            />
            Include archived
          </label>
        </div>
        {accounts.isLoading && <SkeletonRows rows={3} />}
        {!accounts.isLoading && accounts.data?.length === 0 && (
          <EmptyState
            icon={<AccountsIcon />}
            title="No accounts yet"
            description="Add your first account to start recording transactions against it."
            action={<Button onClick={() => setIsAdding(true)}>Add account</Button>}
          />
        )}
        <ul className="divide-y divide-slate-100">
          {accounts.data?.map((account) => (
            <li
              className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
              key={account.id}
            >
              <div className="flex min-w-0 items-center gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <AccountsIcon />
                </span>
                <div className="min-w-0">
                  {renamingId === account.id ? (
                    <form
                      className="flex items-center gap-2"
                      onSubmit={(event) => submitRename(event, account.id)}
                    >
                      <Input
                        className="w-48 py-1"
                        aria-label="Account name"
                        value={rename}
                        onChange={(event) => setRename(event.target.value)}
                        autoFocus
                      />
                      <Button size="sm" type="submit">
                        Save
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setRenamingId(null)}>
                        Cancel
                      </Button>
                    </form>
                  ) : (
                    <p className="truncate font-medium">{account.name}</p>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <Badge tone="brand">{accountTypeLabels[account.type]}</Badge>
                    <span>{account.currency}</span>
                    {account.archived && <Badge>Archived</Badge>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <p
                  className={`tabular mr-2 text-lg font-semibold ${account.balanceMinor < 0 ? 'text-expense-700' : ''}`}
                >
                  {formatMinor(account.balanceMinor, account.currency)}
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setRenamingId(account.id);
                    setRename(account.name);
                  }}
                >
                  <PencilIcon className="h-4 w-4" />
                  Rename
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    update.mutate({ id: account.id, patch: { archived: !account.archived } })
                  }
                >
                  <ArchiveIcon className="h-4 w-4" />
                  {account.archived ? 'Unarchive' : 'Archive'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Modal open={isAdding} title="Add account" onClose={closeAdd}>
        <form className="space-y-4" onSubmit={submit}>
          <ErrorBanner error={formError ? new Error(formError) : create.error} />
          <Field label="Name">
            <Input
              required
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type">
              <Select value={type} onChange={(event) => setType(event.target.value as AccountType)}>
                {Object.entries(accountTypeLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Currency">
              <Input
                className="uppercase"
                maxLength={3}
                required
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
              />
            </Field>
          </div>
          <Field label="Opening balance">
            <Input
              inputMode="decimal"
              placeholder="0.00"
              value={openingBalance}
              onChange={(event) => setOpeningBalance(event.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={closeAdd}>
              Cancel
            </Button>
            <Button disabled={create.isPending} type="submit">
              {create.isPending ? 'Adding…' : 'Add account'}
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
