import { useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { Button, PageHeader, StatusMessage } from '../../components/PagePrimitives';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import {
  AdminDataTable,
  AdminPagination,
  AdminSearch,
  adminInputClass,
  useAdminPagination,
  type AdminTableColumn,
} from '../../components/admin/AdminPrimitives';
import { useAuth } from '../../context/AuthContext';
import { apiClient, ApiRequestError, type AccountAction, type ManagedAccount } from '../../services/apiClient';
import { formatDate } from '../../utils/cn';
import { formatFriendlyError } from '../../utils/errorFormat';

type RoleFilter = 'all' | 'admin' | 'learner';

const labels = {
  grant: 'Grant admin access',
  revoke: 'Revoke admin access',
  disable: 'Disable account',
  enable: 'Enable account',
  delete: 'Delete account',
} satisfies Record<AccountAction, string>;

function UserAvatar({ profile }: { profile: ManagedAccount }) {
  const name = profile.displayName || 'Learner';
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'L';

  return (
    <span className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-100 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
      {initials}
      {profile.photoURL && (
        <img
          src={profile.photoURL}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
    </span>
  );
}

export function AdminUsersPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<ManagedAccount[]>([]);
  const [readOnly, setReadOnly] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [pendingChange, setPendingChange] = useState<{
    target: ManagedAccount;
    action: AccountAction;
  } | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiClient.listAccounts();
      setUsers(result.users);
      setReadOnly(result.readOnly);
    } catch (err) {
      setUsers([]);
      setError(formatFriendlyError(err, 'Unable to load registered users.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return users
      .filter((profile) => {
        const isAdmin = profile.admin;
        const matchesRole =
          roleFilter === 'all' ||
          (roleFilter === 'admin' && isAdmin) ||
          (roleFilter === 'learner' && !isAdmin);
        const matchesSearch =
          !query ||
          `${profile.displayName} ${profile.email}`.toLocaleLowerCase().includes(query);
        return matchesRole && matchesSearch;
      })
      .sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''));
  }, [users, search, roleFilter]);

  const pagination = useAdminPagination(filteredUsers, 25);

  const handleChange = async () => {
    if (readOnly || !pendingChange || updatingUid) return;
    const { target, action } = pendingChange;
    setUpdatingUid(target.uid);
    setActionError(null);
    setSuccess(null);
    try {
      await apiClient.changeAccount(target.uid, action, action === 'delete' ? target.uid : undefined);
      setSuccess(labels[action] + ' completed for ' + (target.email || target.uid) + '.');
    } catch (err) {
      setActionError(err instanceof ApiRequestError ? err.message : 'Unable to confirm the change. Check account status before retrying.');
    } finally {
      setPendingChange(null);
      await loadUsers();
      setUpdatingUid(null);
    }
  };

  const columns: AdminTableColumn<ManagedAccount>[] = [
    {
      key: 'name',
      header: 'User',
      render: (profile) => (
        <div className="flex items-center gap-3">
          <UserAvatar profile={profile} />
          <div className="min-w-0">
            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
              {profile.displayName || 'Unnamed account'}
            </p>
            <p className="max-w-[260px] truncate text-xs text-zinc-500 dark:text-zinc-400">{profile.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Access',
      render: (profile) => {
        const hasAdminAccess = profile.admin;
        return (
          <span
            className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              hasAdminAccess
                ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
            }`}
          >
            {hasAdminAccess ? 'Admin + learner' : 'Learner'}
            {profile.deleting ? ' / Deletion pending' : profile.missing ? ' / Auth missing' : profile.disabled ? ' / Disabled' : ''}
          </span>
        );
      },
    },
    {
      key: 'joined',
      header: 'Joined',
      className: 'whitespace-nowrap text-xs text-zinc-500 dark:text-zinc-400',
      render: (profile) => profile.createdAt ? formatDate(new Date(profile.createdAt)) : '—',
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (profile) => {
        if (profile.primary || profile.uid === user?.uid || (profile.missing && !profile.deleting)) {
          return (
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {profile.primary ? 'Primary admin' : profile.missing ? 'Unavailable' : 'Your account'}
            </span>
          );
        }
        if (readOnly) return <span className="text-xs text-zinc-500 dark:text-zinc-400">Read only</span>;
        const role = profile.admin ? 'revoke' : 'grant';
        const status = profile.disabled ? 'enable' : 'disable';
        return (
          <select
            aria-label={'Actions for ' + (profile.email || profile.uid)}
            className={adminInputClass + ' w-28 text-sm'}
            value=""
            disabled={updatingUid !== null}
            onChange={event => setPendingChange({ target: profile, action: event.target.value as AccountAction })}
          >
            <option value="" disabled>Actions</option>
            {!profile.deleting && (
              <option value={role} disabled={!profile.admin && (!profile.verified || profile.disabled)}>
                {labels[role]}
              </option>
            )}
            {!profile.deleting && <option value={status}>{labels[status]}</option>}
            <option value="delete">{profile.deleting ? 'Retry deletion' : labels.delete}</option>
          </select>
        );
      },
    },
  ];

  const summary = loading
    ? 'Loading registered accounts…'
    : error
      ? 'Registered account count unavailable.'
      : `${users.length} registered account${users.length === 1 ? '' : 's'}. Administrator access is additional to learner access.`;

  return (
    <AdminLayout breadcrumb="Admin Console / Users">
      <div className="space-y-5">
        <PageHeader title="Users" description={summary} />

        {readOnly && (
          <StatusMessage tone="warning">
            Showing Firestore profiles only. The server lacks Firebase Authentication permissions.
            Account actions are unavailable.
          </StatusMessage>
        )}
        {actionError && <StatusMessage tone="error">{actionError}</StatusMessage>}
        {success && <StatusMessage tone="success">{success}</StatusMessage>}
        {error && <StatusMessage tone="error">{error}</StatusMessage>}

        <section
          aria-label="User filters"
          data-spatial-card="panel"
          className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900 sm:flex-row sm:items-center"
        >
          <AdminSearch
            value={search}
            onChange={setSearch}
            placeholder="Search name or email…"
            label="Search users by name or email"
          />
          <label className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="shrink-0">Access</span>
            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value as RoleFilter)}
              className={`${adminInputClass} min-w-48`}
            >
              <option value="all">All accounts</option>
              <option value="admin">Administrators</option>
              <option value="learner">Learners without admin access</option>
            </select>
          </label>
        </section>

        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {loading
            ? 'Loading users…'
            : error
              ? 'User results are unavailable.'
              : `${filteredUsers.length} matching accounts`}
        </p>

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : error ? (
          <StatusMessage tone="error" className="flex flex-wrap items-center justify-between gap-3">
            <span>User records could not be loaded.</span>
            <Button size="sm" onClick={() => void loadUsers()}>
              Retry
            </Button>
          </StatusMessage>
        ) : (
          <>
            <AdminDataTable
              columns={columns}
              rows={pagination.pageItems}
              getRowKey={(profile) => profile.uid}
              caption="Registered users and their access"
              emptyMessage="No users match the current search and access filter."
              minWidthClass="min-w-[700px] lg:min-w-0"
            />
            <AdminPagination
              page={pagination.page}
              pageCount={pagination.pageCount}
              firstItem={pagination.firstItem}
              lastItem={pagination.lastItem}
              total={filteredUsers.length}
              onPageChange={pagination.setPage}
            />
          </>
        )}

        <ConfirmDialog
          open={pendingChange !== null}
          title={pendingChange ? labels[pendingChange.action] + '?' : ''}
          description={pendingChange
            ? (pendingChange.target.email || pendingChange.target.uid) + ' (' + pendingChange.target.uid + '). ' +
              (pendingChange.action === 'delete'
                ? 'This permanently deletes the sign-in account and private learning data. Shared content stays available. This cannot be undone.'
                : {
                    grant: 'This user will be able to manage users and shared content.',
                    revoke: 'This removes admin privileges and keeps learner data.',
                    disable: 'This blocks access while keeping the account and its data.',
                    enable: 'This restores sign-in with the existing account permissions.',
                  }[pendingChange.action])
            : ''}
          confirmLabel={pendingChange?.action === 'delete' ? 'Permanently delete' : pendingChange ? labels[pendingChange.action] : ''}
          destructive={!!pendingChange && ['delete', 'disable', 'revoke'].includes(pendingChange.action)}
          loading={updatingUid !== null}
          onConfirm={() => void handleChange()}
          onCancel={() => {
            if (!updatingUid) setPendingChange(null);
          }}
        />
      </div>
    </AdminLayout>
  );
}
