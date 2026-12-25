import { useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { removeOrganizerRole } from '@/api/users';
import { buttonClass, FormMessage } from '@/components/ui/FormField';

interface Props {
  userId: string;
  userName: string;
  onClose: () => void;
  /** Zavolá se po úspěšném odebrání role. */
  onRemoved: () => void;
}

/** Potvrzení odebrání role organizátora. */
export function RemoveOrganizerDialog({ userId, userName, onClose, onRemoved }: Props) {
  const queryClient = useQueryClient();
  const backRef = useRef<HTMLButtonElement>(null);

  const mutation = useMutation({
    mutationFn: () => removeOrganizerRole(userId),
    onSuccess: () => {
      onRemoved();
      onClose();
    },
    // I po chybě načteme aktuální stav, uživatele mohl mezitím změnit jiný správce.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  });

  useEffect(() => backRef.current?.focus(), []);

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
        aria-labelledby="remove-organizer-title"
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-xl"
      >
        <h2 id="remove-organizer-title" className="text-lg font-bold">
          Odebrat roli organizátora uživateli „{userName}“?
        </h2>
        <p className="mt-2 text-sm text-muted">
          Uživatel hned ztratí přístup do administrace. Akce, účinkující a novinky, které vytvořil,
          v systému zůstanou. O roli může později požádat znovu.
        </p>
        {mutation.error && (
          <div className="mt-3">
            <FormMessage kind="error">{mutation.error.message}</FormMessage>
          </div>
        )}
        <div className="mt-4 flex justify-end gap-3">
          <button
            ref={backRef}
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
            {mutation.isPending ? 'Odebírám...' : 'Odebrat roli'}
          </button>
        </div>
      </div>
    </div>
  );
}
