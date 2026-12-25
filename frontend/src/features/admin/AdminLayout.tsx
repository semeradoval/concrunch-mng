import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { getOrganizerRequests } from '@/api/users';
import { useAuth } from '@/features/auth/AuthContext';
import { displayName } from '@/lib/user';

const links: { to: string; label: string; count?: number }[] = [
  { to: '/admin/program', label: 'Program' },
  { to: '/admin/ucinkujici', label: 'Účinkující' },
  { to: '/admin/mista', label: 'Místa' },
  { to: '/admin/tagy', label: 'Tagy' },
  { to: '/admin/novinky', label: 'Novinky' },
];

export function AdminLayout() {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();

  // Počet čekajících žádostí o roli organizátora vidí jen správce
  const isAdmin = hasRole('admin');
  const requests = useQuery({
    queryKey: ['organizer-requests'],
    queryFn: getOrganizerRequests,
    enabled: isAdmin,
  });

  const allLinks = isAdmin
    ? [
        ...links,
        { to: '/admin/organizatori', label: 'Organizátoři', count: requests.data?.length },
        { to: '/admin/audit-log', label: 'Audit log' },
      ]
    : links;

  return (
    <div className="min-h-dvh bg-bg text-text">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="text-sm font-extrabold tracking-widest text-accent">
            CONCRUNCH MANAGER
          </span>
          <nav className="flex gap-4 text-sm">
            {allLinks.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  clsx('font-medium', isActive ? 'text-accent' : 'text-muted hover:text-text')
                }
              >
                {l.label}
                {!!l.count && (
                  <span
                    aria-label={`čekající žádosti: ${l.count}`}
                    className="ml-1.5 rounded-full bg-accent px-1.5 py-0.5 text-xs font-bold text-on-accent"
                  >
                    {l.count}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm text-muted">
            <span>{user ? displayName(user) : ''}</span>
            <button
              className="hover:text-text"
              onClick={() => {
                logout();
                navigate('/program');
              }}
            >
              Odhlásit se
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
