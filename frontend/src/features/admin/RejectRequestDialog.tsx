import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { decideOrganizerRequest } from '@/api/users';
import { buttonClass, FormMessage, inputClass } from '@/components/ui/FormField';

const MAX_REASON = 500;

interface Props {
  userId: string;
  userName: string;
  onClose: () => void;
  /** Zavolá se po úspěšném zamítnutí žádosti. */
  onRejected: () => void;
}

/** Zamítnutí žádosti o roli organizátora s nepovinným důvodem. */
export function RejectRequestDialog({ userId, userName, onClose, onRejected }: Props) {
  const queryClient = useQueryClient();
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState('');

  const mutation = useMutation({
    mutationFn: () => decideOrganizerRequest(userId, 'rejected', reason.trim()),
    onSuccess: () => {
      onRejected();
      onClose();
    },
    // I po chybě načteme aktuální stav, žádost mohl mezitím vyřídit jiný správce.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['organizer-requests'] }),
  });

  useEffect(() => reasonRef.current?.focus(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !mutation.isPending && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mutation.isPending, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={(e) => e.target === e.currentTarget && !mutation.isPending && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reject-request-title"
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-xl"
      >
        <h2 id="reject-request-title" className="text-lg font-bold">
          Zamítnout žádost uživatele „{userName}“?
        </h2>
        <p className="mt-2 text-sm text-muted">
          Uživatel uvidí zamítnutí i důvod ve svém účtu. O roli může požádat znovu.
        </p>
        <label className="mt-4 block text-sm">
          <span className="mb-1 block font-medium">Důvod zamítnutí (nepovinné)</span>
          <textarea
            ref={reasonRef}
            rows={3}
            maxLength={MAX_REASON}
            className={inputClass}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={mutation.isPending}
          />
        </label>
        {mutation.error && (
          <div className="mt-3">
            <FormMessage kind="error">{mutation.error.message}</FormMessage>
          </div>
        )}
        <div className="mt-4 flex justify-end gap-3">
          <button
            type="button"
            className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-border/40 disabled:opacity-50"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            Zpět
          </button>
          <button
            type="button"
            className={`${buttonClass} !bg-red-500 !text-white`}
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? 'Zamítám...' : 'Zamítnout žádost'}
          </button>
        </div>
      </div>
    </div>
  );
}
