import { useEffect, useMemo, useState } from 'react';
import { Shield, ShieldOff } from 'lucide-react';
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
import {
  adminGetAdmins,
  adminGetAllUsers,
  adminSetUserAdminStatus,
} from '../../services/firestoreService';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../constants/admin';
import type { UserProfile } from '../../types/models';
import { formatDate } from '../../utils/cn';
import { formatFriendlyError } from '../../utils/errorFormat';

type RoleFilter = 'all' | 'admin' | 'learner';

function UserAvatar({ profile }: { profile: UserProfile }) {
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
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [adminUids, setAdminUids] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [pendingChange, setPendingChange] = useState<{
    target: UserProfile;
    makeAdmin: boolean;
  } | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const [allUsers, admins] = await Promise.all([adminGetAllUsers(), adminGetAdmins()]);
      setUsers(allUsers);
      setAdminUids(new Set(admins.map((admin) => admin.uid)));
    } catch (err) {
      setUsers([]);
      setAdminUids(new Set());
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
        const isAdmin = profile.email === BOOTSTRAPPED_ADMIN_EMAIL || adminUids.has(profile.uid);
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
  }, [users, adminUids, search, roleFilter]);

  const pagination = useAdminPagination(filteredUsers, 25);

  const handleRoleChange = async (target: UserProfile, makeAdmin: boolean) => {
    if (!user) {
      setError('Your administrator session is unavailable. Sign in again before changing access.');
      return;
    }
    setUpdatingUid(target.uid);
    setError(null);
    setSuccess(null);
    try {
      await adminSetUserAdminStatus({
        targetUid: target.uid,
        targetEmail: target.email,
        grantedByUid: user.uid,
        makeAdmin,
      });
      setPendingChange(null);
      setSuccess(
        makeAdmin
          ? `Administrator access granted to ${target.displayName || target.email}.`
          : `Administrator access revoked for ${target.displayName || target.email}.`
      );
      await loadUsers();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to update administrator access.'));
    } finally {
      setUpdatingUid(null);
    }
  };

  const columns: AdminTableColumn<UserProfile>[] = [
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
        const hasAdminAccess =
          profile.email === BOOTSTRAPPED_ADMIN_EMAIL || adminUids.has(profile.uid);
        return (
          <span
            className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              hasAdminAccess
                ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
            }`}
          >
            {hasAdminAccess ? 'Admin + learner' : 'Learner'}
          </span>
        );
      },
    },
    {
      key: 'joined',
      header: 'Joined',
      className: 'whitespace-nowrap text-xs text-zinc-500 dark:text-zinc-400',
      render: (profile) => profile.createdAt ? formatDate(profile.createdAt) : '—',
    },
    {
      key: 'actions',
      header: 'Admin access',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (profile) => {
        const isBootstrapped = profile.email === BOOTSTRAPPED_ADMIN_EMAIL;
        const hasAdminDoc = adminUids.has(profile.uid);
        if (isBootstrapped) {
          return <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Primary admin</span>;
        }
        return (
          <Button
            size="sm"
            variant={hasAdminDoc ? 'danger' : 'secondary'}
            disabled={updatingUid !== null}
            onClick={() => setPendingChange({ target: profile, makeAdmin: !hasAdminDoc })}
            leadingIcon={
              hasAdminDoc ? (
                <ShieldOff aria-hidden="true" className="h-3.5 w-3.5" />
              ) : (
                <Shield aria-hidden="true" className="h-3.5 w-3.5" />
              )
            }
          >
            {hasAdminDoc ? 'Revoke' : 'Grant'}
          </Button>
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

        {success && <StatusMessage tone="success">{success}</StatusMessage>}
        {error && <StatusMessage tone="error">{error}</StatusMessage>}

        <section
          aria-label="User filters"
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
          title={pendingChange?.makeAdmin ? 'Grant administrator access?' : 'Revoke administrator access?'}
          description={
            pendingChange
              ? pendingChange.makeAdmin
                ? `Grant admin workspace access to ${pendingChange.target.displayName || 'this user'} (${pendingChange.target.email})? Their learner access remains unchanged.`
                : `Remove admin workspace access from ${pendingChange.target.displayName || 'this user'} (${pendingChange.target.email})? The current service does not prevent self-revocation or removing the final non-primary administrator; verify another admin will remain available.`
              : ''
          }
          confirmLabel={pendingChange?.makeAdmin ? 'Grant access' : 'Revoke access'}
          destructive={pendingChange?.makeAdmin === false}
          loading={pendingChange ? updatingUid === pendingChange.target.uid : false}
          onConfirm={() => {
            if (pendingChange) void handleRoleChange(pendingChange.target, pendingChange.makeAdmin);
          }}
          onCancel={() => {
            if (!updatingUid) setPendingChange(null);
          }}
        />
      </div>
    </AdminLayout>
  );
}
