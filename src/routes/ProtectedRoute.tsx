import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingSkeleton } from '../components/LoadingSkeleton';

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const { user, emailVerified, isAdmin, loading, signingIn } = useAuth();
  const location = useLocation();

  if (loading || signingIn) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-8 max-w-4xl mx-auto">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  const from = `${location.pathname}${location.search}${location.hash}`;
  if (!user) {
    return <Navigate to={requireAdmin ? '/admin/login' : '/login'} state={{ from }} replace />;
  }

  if (!emailVerified) {
    return <Navigate to="/verify-email" state={{ from }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
}
