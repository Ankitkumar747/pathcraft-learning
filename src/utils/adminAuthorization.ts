import { BOOTSTRAPPED_ADMIN_EMAIL } from '../constants/admin';

export function hasAdminAccess(
  email: string | null,
  emailVerified: boolean,
  hasAdminRecord: boolean,
): boolean {
  return (
    emailVerified &&
    (email === BOOTSTRAPPED_ADMIN_EMAIL || hasAdminRecord)
  );
}
