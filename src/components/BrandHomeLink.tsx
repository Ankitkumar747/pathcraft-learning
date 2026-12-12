import type { MouseEvent, ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

interface BrandHomeLinkProps {
  children: ReactNode;
  className: string;
  to: string;
  onClick?: () => void;
  title?: string;
}

export function BrandHomeLink({ children, className, to, onClick, title }: BrandHomeLinkProps) {
  const location = useLocation();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.();
    if (location.pathname === to && !location.search && !location.hash) {
      event.preventDefault();
    }
  };

  return (
    <Link
      to={to}
      onClick={handleClick}
      aria-label="PathCraft Home"
      title={title}
      className={`group cursor-pointer rounded-lg transition-colors hover:text-blue-700 dark:hover:text-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950 ${className}`}
    >
      {children}
    </Link>
  );
}
