import { useEffect, useState } from 'react';
import { Shield, ShieldOff } from 'lucide-react';
import { AdminLayout } from '../../layouts/AdminLayout';
import { useAuth } from '../../context/AuthContext';
import {
  adminGetAdmins,
  adminGetAllUsers,
  adminSetUserAdminStatus,
} from '../../services/firestoreService';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../firebase/config';
import type { UserProfile } from '../../types/models';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { formatDate } from '../../utils/cn';
import { formatFriendlyError } from '../../utils/errorFormat';

export function AdminUsersPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [adminUids, setAdminUids] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const [allUsers, admins] = await Promise.all([adminGetAllUsers(), adminGetAdmins()]);
      setUsers(allUsers);
      setAdminUids(new Set(admins.map((a) => a.uid)));
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to load users.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const toggleAdmin = async (target: UserProfile, makeAdmin: boolean) => {
    if (!user) return;
    setUpdatingUid(target.uid);
    setError(null);
    try {
      await adminSetUserAdminStatus({
        targetUid: target.uid,
        targetEmail: target.email,
        grantedByUid: user.uid,
        makeAdmin,
      });
      await loadUsers();
    } catch (err) {
      setError(formatFriendlyError(err, 'Unable to update admin role.'));
    } finally {
      setUpdatingUid(null);
    }
  };

  return (
    <AdminLayout breadcrumb="Admin Console / Users">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1">
            User Management
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            View registered learners and manage verified administrator access.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium">Name</th>
                  <th className="py-3 px-4 font-medium">Email</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium">Joined</th>
                  <th className="py-3 px-5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => {
                  const isBootstrapped = u.email === BOOTSTRAPPED_ADMIN_EMAIL;
                  const hasAdminDoc = adminUids.has(u.uid);
                  const isRowAdmin = isBootstrapped || hasAdminDoc;

                  return (
                    <tr key={u.uid}>
                      <td className="py-3.5 px-5 font-medium text-slate-900 dark:text-slate-100">
                        {u.displayName}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{u.email}</td>
                      <td className="py-3.5 px-4 font-medium">
                        {isRowAdmin ? (
                          <span className="text-blue-700 dark:text-blue-400">Admin</span>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-400">Student</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500">{formatDate(u.createdAt)}</td>
                      <td className="py-3.5 px-5 text-right">
                        {isBootstrapped ? (
                          <span className="text-xs text-slate-400">Primary Admin</span>
                        ) : (
                          <button
                            type="button"
                            disabled={updatingUid === u.uid}
                            onClick={() => void toggleAdmin(u, !hasAdminDoc)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                          >
                            {hasAdminDoc ? (
                              <>
                                <ShieldOff className="w-3.5 h-3.5 text-red-600" />
                                <span>Revoke Admin</span>
                              </>
                            ) : (
                              <>
                                <Shield className="w-3.5 h-3.5 text-blue-700" />
                                <span>Grant Admin</span>
                              </>
                            )}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
