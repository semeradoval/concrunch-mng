import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import { createNews, getNewsAdmin, updateNews, withdrawNews } from '@/api/news';
import { getEventsAdmin } from '@/api/events';
import { dayLabel } from '@/features/program/mapEvent';
import { Card } from '@/components/ui/Card';
import { buttonClass, Field, FormMessage, inputClass, RequiredNote } from '@/components/ui/FormField';
import { newsDraftFromEvent } from './newsFromEvent';
import { PublishedNewsNotice } from './PublishedNewsNotice';
import { newsSchema, type NewsFormValues } from './newsSchema';

// Výchozí stav je Publikováno (BUC US6, krok 4).
const defaultValues: NewsFormValues = { title: '', content: '', status: 'published', eventId: '' };

export function NewsFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const newsQuery = useQuery({
    queryKey: ['news-admin'],
    queryFn: getNewsAdmin,
    // Nová novinka potřebuje čerstvý seznam, aby ukázala, co už je k akci zveřejněné.
    refetchOnMount: isEdit ? true : 'always',
  });
  const eventsQuery = useQuery({ queryKey: ['events-admin'], queryFn: getEventsAdmin });
  // Vygenerovat jde z akce v programu (zveřejněné nebo zrušené), koncepty se nenabízejí.
  const eventOptions = (eventsQuery.data ?? []).filter((e) => e.status !== 'draft');
  const [generated, setGenerated] = useState(false);
  // Poslední vygenerovaný návrh – podle něj poznáme, jestli organizátor text mezitím sám upravil.
  const lastDraft = useRef<{ title: string; content: string } | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const existing = newsQuery.data?.find((n) => n._id === id);
  const notFound = isEdit && newsQuery.isSuccess && !existing;

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    getValues,
    watch,
    formState: { errors },
  } = useForm<NewsFormValues>({ resolver: zodResolver(newsSchema), defaultValues });

  useEffect(() => {
    if (existing) {
      reset({
        title: existing.title,
        content: existing.content,
        status: existing.status,
        eventId: existing.eventId ?? '',
      });
    }
  }, [existing, reset]);

  // Zveřejněné novinky ke stejné akci. U úpravy už zveřejněné novinky se nenabízejí, ta novou informaci nepřináší.
  const selectedEventId = watch('eventId');
  const isDraft = watch('status') !== 'published';
  const publishedForEvent =
    selectedEventId && existing?.status !== 'published' && !(isEdit && !existing)
      ? (newsQuery.data ?? [])
          .filter((n) => n.eventId === selectedEventId && n.status === 'published' && n._id !== id)
          .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
      : [];
  const [toWithdraw, setToWithdraw] = useState<string[]>([]);

  const mutation = useMutation({
    mutationFn: async (data: NewsFormValues) => {
      await (id ? updateNews(id, data) : createNews(data));
      // Staré novinky se stáhnou až po zveřejnění nové, aby návštěvníci nezůstali bez informace.
      const old = data.status === 'published' ? publishedForEvent.filter((n) => toWithdraw.includes(n._id)) : [];
      const results = await Promise.allSettled(old.map((n) => withdrawNews(n._id)));
      // 404 a 409 znamenají, že novinka už zveřejněná není – to je výsledek, který organizátor chtěl.
      return old
        .filter((_, i) => {
          const result = results[i];
          return (
            result.status === 'rejected' &&
            !(result.reason instanceof ApiError && [404, 409].includes(result.reason.status))
          );
        })
        .map((n) => n.title);
    },
    onSuccess: (withdrawFailed) => {
      queryClient.invalidateQueries({ queryKey: ['news-admin'] });
      queryClient.invalidateQueries({ queryKey: ['news'] });
      navigate('/admin/novinky', withdrawFailed.length ? { state: { withdrawFailed } } : undefined);
    },
  });

  // Výběr akce předvyplní nadpis a text (BUC US6, krok 5a). Akci před tím znovu načteme,
  // aby šlo odhalit, že mezitím zmizela (5b).
  const handleEventChange = async (eventId: string) => {
    setValue('eventId', eventId);
    setGenerated(false);
    setGenerateError(null);
    if (!eventId) return;
    const fresh = await queryClient.fetchQuery({ queryKey: ['events-admin'], queryFn: getEventsAdmin, staleTime: 0 });
    const event = fresh.find((e) => e._id === eventId && e.status !== 'draft');
    if (!event) {
      setValue('eventId', '');
      setGenerateError('Akce nebyla nalezena. Vyberte jinou akci, nebo napište text sami.');
      return;
    }
    const draft = newsDraftFromEvent(event);
    // Rozepsaný (nebo ručně upravený) text nepřepisujeme bez ptaní (BUC US6, krok 5c).
    const { title, content } = getValues();
    const hasOwnText =
      (title.trim() !== '' || content.trim() !== '') &&
      !(lastDraft.current && lastDraft.current.title === title && lastDraft.current.content === content);
    if (hasOwnText && !window.confirm('Nadpis nebo text už jsou vyplněné. Přepsat je textem vygenerovaným z akce?')) {
      return; // akce zůstane vybraná (aktualita na ni bude odkazovat), text se nemění
    }
    lastDraft.current = draft;
    setValue('title', draft.title, { shouldValidate: true });
    setValue('content', draft.content, { shouldValidate: true });
    setGenerated(true);
  };

  // Příchod ze zrušené akce (BUC US5 → US6, krok 3a): formulář se rovnou předvyplní z akce v adrese.
  const prefillEventId = !isEdit ? searchParams.get('akce') : null;
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefillEventId && !prefilled.current) {
      prefilled.current = true;
      void handleEventChange(prefillEventId);
    }
  }, [prefillEventId]);

  const busy = mutation.isPending || (isEdit && newsQuery.isLoading) || notFound;

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">{isEdit ? 'Upravit novinku' : 'Nová novinka'}</h1>
        <Link to="/admin/novinky" className="text-sm text-muted hover:text-text">
          Zpět na novinky
        </Link>
      </div>
      <Card className="max-w-2xl">
        {isEdit && newsQuery.error && (
          <div className="mb-4">
            <FormMessage kind="error">Novinku se nepodařilo načíst. {newsQuery.error.message}</FormMessage>
          </div>
        )}
        {notFound && (
          <div className="mb-4">
            <FormMessage kind="error">Novinka nebyla nalezena, možná už byla smazána.</FormMessage>
          </div>
        )}
        <form noValidate onSubmit={handleSubmit((v) => mutation.mutate(v))} className="flex flex-col gap-4">
          <RequiredNote />
          <Field
            label="Vygenerovat z akce"
            hint="Nepovinné. Předvyplní nadpis a text podle akce a novinka bude na akci odkazovat."
          >
            <select
              className={inputClass}
              disabled={busy}
              value={watch('eventId')}
              {...register('eventId', { onChange: (e) => void handleEventChange(e.target.value) })}
            >
              <option value="">— bez akce —</option>
              {eventOptions.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.title} ({dayLabel(e.day.slice(0, 10))} {e.startTime}
                  {e.status === 'cancelled' ? ', zrušeno' : ''})
                </option>
              ))}
            </select>
          </Field>
          {generateError && <FormMessage kind="error">{generateError}</FormMessage>}
          {generated && (
            <FormMessage kind="warning">Text byl vygenerován z akce – před zveřejněním ho zkontrolujte.</FormMessage>
          )}
          {!isEdit && selectedEventId && newsQuery.error && (
            <FormMessage kind="error">
              Nepodařilo se ověřit, jestli k akci už je zveřejněná novinka. {newsQuery.error.message}
            </FormMessage>
          )}
          <PublishedNewsNotice
            items={publishedForEvent}
            selected={toWithdraw}
            onChange={setToWithdraw}
            isDraft={isDraft}
            disabled={busy}
          />
          <Field label="Nadpis" required error={errors.title?.message}>
            <input className={inputClass} disabled={busy} aria-required="true" {...register('title')} />
          </Field>
          <Field label="Text novinky" required error={errors.content?.message}>
            <textarea
              rows={8}
              className={inputClass}
              disabled={busy}
              aria-required="true"
              {...register('content')}
            />
          </Field>
          <Field
            label="Stav"
            error={errors.status?.message}
            hint="Koncept vidí jen organizátoři; publikovaná novinka se zobrazí návštěvníkům."
          >
            <select className={inputClass} disabled={busy} {...register('status')}>
              <option value="draft">Koncept</option>
              <option value="published">Publikováno</option>
              {existing?.status === 'withdrawn' && <option value="withdrawn">Zveřejnění zrušeno</option>}
            </select>
          </Field>
          {mutation.error && <FormMessage kind="error">{mutation.error.message}</FormMessage>}
          <button type="submit" className={`${buttonClass} self-start`} disabled={busy}>
            {mutation.isPending ? 'Ukládám...' : isEdit ? 'Uložit změny' : 'Vytvořit novinku'}
          </button>
        </form>
      </Card>
    </>
  );
}
