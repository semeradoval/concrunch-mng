import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AUDIT_MAX_LIMIT, getAuditLog } from '@/api/audit';
import { getUsers } from '@/api/users';
import { FormMessage } from '@/components/ui/FormField';
import type { Role } from '@/types/api';

const DEFAULT_LIMIT = 100;

/** České názvy událostí; neznámý kód se zobrazí tak, jak přišel z backendu. */
const ACTION_LABELS: Record<string, string> = {
  'event.created': 'Vytvoření akce',
  'event.updated': 'Úprava akce',
  'event.cancelled': 'Zrušení akce',
  'event.deleted': 'Smazání akce',
  // Backend u akcí posílá kódy v tomto tvaru, starší záznamy mají event.created apod.
  'event.create': 'Vytvoření akce',
  'event.update': 'Úprava akce',
  'event.cancel': 'Zrušení akce',
  'event.delete': 'Smazání akce',
  'performer.created': 'Vytvoření účinkujícího',
  'performer.updated': 'Úprava účinkujícího',
  'performer.deleted': 'Smazání účinkujícího',
  'merchant.created': 'Vytvoření místa / vendora',
  'merchant.updated': 'Úprava místa / vendora',
  'merchant.deleted': 'Smazání místa / vendora',
  'news.created': 'Vytvoření novinky',
  'news.updated': 'Úprava novinky',
  'news.withdrawn': 'Zrušení zveřejnění novinky',
  'news.deleted': 'Smazání novinky',
  'tag.created': 'Vytvoření tagu',
  'tag.updated': 'Úprava tagu',
  'tag.deleted': 'Smazání tagu',
  'identity.password_login': 'Přihlášení heslem',
  'identity.google_login': 'Přihlášení přes Google',
  'identity.organizer_request.created': 'Žádost o roli organizátora',
  'identity.organizer_request.decided': 'Rozhodnutí o žádosti organizátora',
  'identity.user.created': 'Vytvoření uživatele',
  'identity.user.updated': 'Úprava uživatele',
  'identity.user.role_changed': 'Změna role uživatele',
  'identity.user.status_changed': 'Změna stavu uživatele',
  'auth.access.denied': 'Odepřený přístup',
};

const ENTITY_LABELS: Record<string, string> = {
  event: 'Akce',
  performer: 'Účinkující',
  merchant: 'Místo / vendor',
  news: 'Novinka',
  tag: 'Tag',
  user: 'Uživatel',
  request: 'Požadavek',
};

const ROLE_LABELS: Record<Role, string> = {
  visitor: 'návštěvník',
  organizer: 'organizátor',
  admin: 'správce',
};

const shortId = (id: string) => (id ? `…${id.slice(-6)}` : '–');

export function AuditLogPage() {
  const [limit, setLimit] = useState(DEFAULT_LIMIT);
  const entries = useQuery({ queryKey: ['audit-log', limit], queryFn: () => getAuditLog(limit) });
  // Jména uživatelů jsou jen doplněk – když se nenačtou, zobrazí se zkrácené ID.
  const users = useQuery({ queryKey: ['users'], queryFn: getUsers });
  const userNames = new Map((users.data ?? []).map((u) => [u._id, u.username]));

  const rows = entries.data ?? [];
  const canLoadMore = !entries.isLoading && rows.length >= limit && limit < AUDIT_MAX_LIMIT;

  return (
    <>
      <h1 className="mb-1 text-2xl font-bold">Audit log</h1>
      <p className="mb-4 text-sm text-muted">Kdo, kdy a co změnil – od nejnovějšího záznamu.</p>

      {entries.error && (
        <div className="mb-4">
          <FormMessage kind="error">Audit log se nepodařilo načíst. {entries.error.message}</FormMessage>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Kdy</th>
              <th className="px-4 py-3 font-medium">Kdo</th>
              <th className="px-4 py-3 font-medium">Akce</th>
              <th className="px-4 py-3 font-medium">Objekt</th>
              <th className="px-4 py-3 font-medium">Změněná pole</th>
            </tr>
          </thead>
          <tbody>
            {entries.isLoading && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-muted">
                  Načítání...
                </td>
              </tr>
            )}
            {!entries.isLoading && !entries.error && rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-muted">
                  Zatím žádné záznamy.
                </td>
              </tr>
            )}
            {rows.map((e) => (
              <tr key={e._id} className="border-b border-border align-top last:border-0">
                <td className="whitespace-nowrap px-4 py-3">{new Date(e.occurredAt).toLocaleString('cs-CZ')}</td>
                <td className="px-4 py-3">
                  {userNames.get(e.actorId) ?? shortId(e.actorId)}
                  <span className="block text-xs text-muted">{ROLE_LABELS[e.actorRole] ?? e.actorRole}</span>
                </td>
                <td className="px-4 py-3">
                  {ACTION_LABELS[e.action] ?? e.action}
                  <span className="block text-xs text-muted">{e.action}</span>
                </td>
                <td className="px-4 py-3">
                  {ENTITY_LABELS[e.entityType] ?? e.entityType}
                  <span className="block text-xs text-muted">{shortId(e.entityId)}</span>
                </td>
                <td className="px-4 py-3 text-muted">{e.changedFields.length ? e.changedFields.join(', ') : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!entries.isLoading && rows.length > 0 && (
        <p className="mt-3 text-xs text-muted">
          Zobrazeno posledních {rows.length} záznamů (backend vrací nejvýše {AUDIT_MAX_LIMIT}; filtrování a stránkování
          zatím API neumí).
        </p>
      )}
      {canLoadMore && (
        <button
          type="button"
          onClick={() => setLimit(AUDIT_MAX_LIMIT)}
          className="mt-2 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-bg"
        >
          Načíst víc (až {AUDIT_MAX_LIMIT})
        </button>
      )}
    </>
  );
}
