import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import { FormMessage } from '@/components/ui/FormField';
import type { EventNotice } from './eventNotice';

const linkClass = 'font-semibold underline';

/** Běžné potvrzení je neutrální, zelená zůstává nabídce aktuality, kde má organizátor ještě co zvážit. */
function PlainNotice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-start gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm">
      <CircleCheck size={16} aria-hidden className="mt-0.5 shrink-0 text-muted" />
      <span>{children}</span>
    </p>
  );
}

export function EventNoticeMessage({ notice }: { notice: EventNotice }) {
  const { id, title, kind } = notice;

  if (kind === 'created') {
    return (
      <PlainNotice>
        Akce „{title}“ byla vytvořena a zveřejněna.{' '}
        <Link to={`/program/${id}`} className={linkClass}>
          Zobrazit akci
        </Link>
      </PlainNotice>
    );
  }
  if (kind === 'draft') {
    return (
      <PlainNotice>
        Akce „{title}“ byla uložena jako koncept. Návštěvníci ji zatím nevidí.{' '}
        <Link to={`/admin/program/${id}`} className={linkClass}>
          Upravit
        </Link>
      </PlainNotice>
    );
  }
  if (kind === 'saved') {
    return <PlainNotice>Změny akce „{title}“ byly uloženy.</PlainNotice>;
  }
  return (
    <FormMessage kind="success">
      {kind === 'cancelled' ? `Akce „${title}“ byla zrušena.` : `Změny akce „${title}“ byly uloženy.`}{' '}
      <Link to={`/admin/novinky/novy?akce=${id}`} className={linkClass}>
        Informovat návštěvníky aktualitou
      </Link>
    </FormMessage>
  );
}
