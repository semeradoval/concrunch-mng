import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { decideOrganizerRequest, getOrganizerRequests, getUsers } from '@/api/users';
import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { FormMessage } from '@/components/ui/FormField';
import type { OrganizerDecision } from '@/types/api';
import { RemoveOrganizerDialog } from './RemoveOrganizerDialog';

interface Decision {
  id: string;
  decision: OrganizerDecision;
  rejectionReason?: string;
}

export function OrganizerApprovalsPage() {
  const queryClient = useQueryClient();
  const requests = useQuery({ queryKey: ['organizer-requests'], queryFn: getOrganizerRequests });

  const users = useQuery({ queryKey: ['users'], queryFn: getUsers });
  const organizers = users.data?.filter((u) => u.role === 'organizer');
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const [removedName, setRemovedName] = useState('');

  const decide = useMutation({
    mutationFn: ({ id, decision, rejectionReason }: Decision) =>
      decideOrganizerRequest(id, decision, rejectionReason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-requests'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const reject = (id: string) => {
    const reason = window.prompt('Důvod zamítnutí (nepovinné):');
    if (reason === null) return; // uživatel akci zrušil
    decide.mutate({ id, decision: 'rejected', rejectionReason: reason.trim() });
  };

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Organizátoři</h1>

      <h2 className="mb-2 text-lg font-bold">Čekající žádosti</h2>

      {requests.isLoading && <p className="text-muted">Načítání…</p>}
      {requests.error && <FormMessage kind="error">{requests.error.message}</FormMessage>}
      {decide.error && <FormMessage kind="error">{decide.error.message}</FormMessage>}

      {requests.data?.length === 0 && <p className="text-muted">Žádné čekající žádosti.</p>}

      <ul className="mt-3 flex flex-col gap-3">
        {requests.data?.map((u) => {
          const busy = decide.isPending && decide.variables?.id === u.id;
          const { message, requestedAt } = u.organizerRequest;
          return (
            <li key={u.id}>
              <Card className="flex flex-wrap items-center gap-3">
                <Avatar name={u.username} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{u.username}</p>
                  {requestedAt && (
                    <p className="text-xs text-muted">
                      Odesláno {new Date(requestedAt).toLocaleString('cs-CZ')}
                    </p>
                  )}
                  {message && <p className="mt-1 text-sm text-muted">„{message}“</p>}
                </div>
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => decide.mutate({ id: u.id, decision: 'approved' })}
                    className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-on-accent disabled:opacity-50"
                  >
                    Schválit
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => reject(u.id)}
                    className="rounded-lg border border-border px-3 py-1.5 text-sm font-semibold text-muted hover:text-text disabled:opacity-50"
                  >
                    Zamítnout
                  </button>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      <h2 className="mb-2 mt-8 text-lg font-bold">Schválení organizátoři</h2>

      {removedName && (
        <FormMessage kind="success">Uživateli „{removedName}“ byla odebrána role organizátora.</FormMessage>
      )}
      {users.isLoading && <p className="text-muted">Načítání…</p>}
      {users.error && (
        <FormMessage kind="error">Organizátory se nepodařilo načíst. {users.error.message}</FormMessage>
      )}
      {organizers?.length === 0 && <p className="text-muted">Zatím žádní schválení organizátoři.</p>}

      <ul className="mt-3 flex flex-col gap-3">
        {organizers?.map((u) => {
          const name = u.name || u.username;
          const detail = u.email || u.username;
          return (
            <li key={u._id}>
              <Card className="flex flex-wrap items-center gap-3">
                <Avatar name={name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{name}</p>
                  {detail !== name && <p className="truncate text-xs text-muted">{detail}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRemovedName('');
                    setRemoving({ id: u._id, name });
                  }}
                  className="rounded-lg border border-red-500/60 px-3 py-1.5 text-sm text-red-400 hover:bg-red-500/10"
                >
                  Odebrat roli
                </button>
              </Card>
            </li>
          );
        })}
      </ul>

      {removing && (
        <RemoveOrganizerDialog
          userId={removing.id}
          userName={removing.name}
          onClose={() => setRemoving(null)}
          onRemoved={() => setRemovedName(removing.name)}
        />
      )}
    </>
  );
}
