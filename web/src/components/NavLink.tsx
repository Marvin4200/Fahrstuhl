'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/** Link in der Server-Navigation, der sich selbst als aktiv markiert. */
export function NavLink({ href, exact, children }: { href: string; exact?: boolean; children: ReactNode }) {
  const path = usePathname();
  const active = exact ? path === href : path === href || path.startsWith(`${href}/`);
  const base = 'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors';
  return (
    <Link href={href} aria-current={active ? 'page' : undefined} className={active ? `${base} bg-surface-2 font-medium text-text` : `${base} text-muted hover:bg-surface hover:text-text`}>
      {children}
    </Link>
  );
}
