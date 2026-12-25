import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { decideOrganizerRequest, getOrganizerRequests, getUsers } from '@/api/users';
import { Avatar } from '@/components/ui/Avatar';
import { Card } from '@/components/ui/Card';
import { FormMessage } from '@/components/ui/FormField';
import { RejectRequestDialog } from './RejectRequestDialog';
import { RemoveOrganizerDialog } from './RemoveOrganizerDialog';

export function OrganizerApprovalsPage() {
  const queryClient = useQueryClient();
  const requests = useQuery({ queryKey: ['organizer-requests'], queryFn: getOrganizerRequests });

  const users = useQuery({ queryKey: ['users'], queryFn: getUsers });
  const organizers = users.data?.filter((u) => u.role === 'organizer');
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const [removedName, setRemovedName] = useState('');

  const [rejecting, setRejecting] = useState<{ id: string; name: string } | null>(null);
  const [decisionMessage, setDecisionMessage] = useState('');

  const approve = useMutation({
    mutationFn: ({ id }: { id: string; name: string }) => decideOrganizerRequest(id, 'approved'),
    onMutate: () => setDecisionMessage(''),
    onSuccess: (_, { name }) =>
      setDecisionMessage(`Žádost uživatele „${name}“ byla schválena.`),
    // I po chybě načteme aktuální stav, žádost mohl mezitím vyřídit jiný správce.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-requests'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Organizátoři</h1>

      <h2 className="mb-2 text-lg font-bold">Čekající žádosti</h2>

      {requests.isLoading && <p className="text-muted">Načítání…</p>}
      {requests.error && <FormMessage kind="error">{requests.error.message}</FormMessage>}
      {approve.error && <FormMessage kind="error">{approve.error.message}</FormMessage>}
      {decisionMessage && <FormMessage kind="success">{decisionMessage}</FormMessage>}

      {requests.data?.length === 0 && <p className="text-muted">Žádné čekající žádosti.</p>}

      <ul className="mt-3 flex flex-col gap-3">
        {requests.data?.map((u) => {
          const busy = approve.isPending && approve.variables?.id === u.id;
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
                    onClick={() => approve.mutate({ id: u.id, name: u.username })}
                    className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-on-accent disabled:opacity-50"
                  >
                    Schválit
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      approve.reset();
                      setDecisionMessage('');
                      setRejecting({ id: u.id, name: u.username });
                    }}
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

      {rejecting && (
        <RejectRequestDialog
          userId={rejecting.id}
          userName={rejecting.name}
          onClose={() => setRejecting(null)}
          onRejected={() =>
            setDecisionMessage(`Žádost uživatele „${rejecting.name}“ byla zamítnuta.`)
          }
        />
      )}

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
