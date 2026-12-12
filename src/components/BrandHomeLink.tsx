import type { MouseEvent, ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface BrandHomeLinkProps {
  children: ReactNode;
  className: string;
  onClick?: () => void;
  title?: string;
}

export function BrandHomeLink({ children, className, onClick, title }: BrandHomeLinkProps) {
  const { user, isAdmin } = useAuth();
  const location = useLocation();
  const homePath = user ? (isAdmin ? '/admin' : '/dashboard') : '/';

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.();
    if (location.pathname === homePath && !location.search && !location.hash) {
      event.preventDefault();
    }
  };

  return (
    <Link
      to={homePath}
      onClick={handleClick}
      aria-label="PathCraft Home"
      title={title}
      className={`group cursor-pointer rounded-lg transition-colors hover:text-blue-700 dark:hover:text-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950 ${className}`}
    >
      {children}
    </Link>
  );
}
