import type { ApiNews } from '@/types/api';
import { formatNewsDate } from './formatNewsDate';

interface Props {
  /** Zveřejněné novinky ke stejné akci, od nejnovější. */
  items: ApiNews[];
  /** ID novinek, u kterých se má po zveřejnění nové zrušit zveřejnění. */
  selected: string[];
  onChange: (ids: string[]) => void;
  /** Nová novinka se ukládá jako koncept – staré se nemění. */
  isDraft: boolean;
  disabled: boolean;
}

/** Upozornění ve formuláři novinky: k vybrané akci už je něco zveřejněné. Organizátor si text přečte a rozhodne. */
export function PublishedNewsNotice({ items, selected, onChange, isDraft, disabled }: Props) {
  if (items.length === 0) return null;

  return (
    <section
      aria-label="Zveřejněné novinky k této akci"
      className="flex flex-col gap-3 rounded-lg border border-accent/50 px-3 py-3 text-sm"
    >
      <p className="font-semibold">
        {items.length === 1 ? 'K této akci už je zveřejněná novinka:' : 'K této akci už jsou zveřejněné novinky:'}
      </p>
      {items.map((n) => (
        <div key={n._id} className="flex flex-col gap-2 border-t border-border pt-3">
          <p>
            <span className="font-semibold">{n.title}</span>{' '}
            {n.publishedAt && <span className="text-muted">(zveřejněno {formatNewsDate(n.publishedAt)})</span>}
          </p>
          <p className="max-h-48 overflow-y-auto whitespace-pre-line text-muted">{n.content}</p>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-0.5 accent-accent"
              disabled={disabled || isDraft}
              checked={!isDraft && selected.includes(n._id)}
              onChange={(e) =>
                onChange(e.target.checked ? [...selected, n._id] : selected.filter((id) => id !== n._id))
              }
            />
            Po zveřejnění nové novinky zrušit zveřejnění staré novinky
          </label>
        </div>
      ))}
      {isDraft && (
        <p className="text-xs text-muted">
          Novinka se ukládá jako koncept, zveřejněné novinky proto zůstanou beze změny.
        </p>
      )}
    </section>
  );
}
