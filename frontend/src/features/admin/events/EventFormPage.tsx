import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import { createEvent, getEventsAdmin, getFestivalConfig, updateEvent } from '@/api/events';
import { getPerformersAdmin, getTags } from '@/api/catalog';
import type { ApiEvent } from '@/types/api';
import { Card } from '@/components/ui/Card';
import { CheckboxGroup } from '@/components/ui/CheckboxGroup';
import { TagPicker } from '@/components/ui/TagPicker';
import { formatFestivalDateRange } from '@/lib/festival';
import { buttonClass, Field, FormMessage, inputClass, RequiredNote } from '@/components/ui/FormField';
import { CancelEventDialog } from './CancelEventDialog';
import { createEventSchema, type EventFormValues } from './eventSchema';
import type { EventNotice, EventNoticeState } from './eventNotice';

const defaultValues: EventFormValues = {
  title: '',
  description: '',
  day: '',
  startTime: '',
  endTime: '',
  location: '',
  status: 'draft',
  performerIds: [],
  tagIds: [],
};

export function EventFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const eventsQuery = useQuery({
    queryKey: ['events-admin'],
    queryFn: getEventsAdmin,
    enabled: isEdit,
  });
  const festivalConfig = useQuery({ queryKey: ['festival-config'], queryFn: getFestivalConfig });
  const validationSchema = useMemo(
    () => createEventSchema(festivalConfig.data?.startDate, festivalConfig.data?.endDate),
    [festivalConfig.data?.startDate, festivalConfig.data?.endDate],
  );

  const existing = eventsQuery.data?.find((e) => e._id === id);
  // Neplatné ID v adrese, nebo akce, kterou mezitím někdo smazal (i během jejího rušení).
  const notFound = isEdit && eventsQuery.isSuccess && !existing;
  const [showCancel, setShowCancel] = useState(false);

  const performers = useQuery({ queryKey: ['performers-admin'], queryFn: getPerformersAdmin });
  const tags = useQuery({ queryKey: ['tags'], queryFn: getTags });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<EventFormValues>({ resolver: zodResolver(validationSchema), defaultValues });

  useEffect(() => {
    if (existing) {
      reset({
        title: existing.title,
        description: existing.description,
        day: existing.day.slice(0, 10),
        startTime: existing.startTime,
        endTime: existing.endTime,
        location: existing.location,
        status: existing.status === 'cancelled' ? 'draft' : existing.status,
        performerIds: existing.performerIds.map((p) => p._id),
        tagIds: existing.tagIds.map((t) => t._id),
      });
    }
  }, [existing, reset]);

  const goToProgram = (eventNotice?: EventNotice) =>
    navigate('/admin/program', { state: eventNotice ? ({ eventNotice } satisfies EventNoticeState) : null });

  const noticeKind = (savedStatus: ApiEvent['status']): EventNotice['kind'] | null => {
    if (!isEdit) return savedStatus === 'published' ? 'created' : 'draft';
    if (!isDirty) return null;
    // Aktualitu nabídneme jen po změně akce, kterou návštěvníci v programu viděli a dál vidí.
    return existing?.status === 'published' && savedStatus === 'published' ? 'updated' : 'saved';
  };

  const mutation = useMutation({
    mutationFn: (payload: EventFormValues) =>
      id ? updateEvent(id, payload) : createEvent(payload),
    onSuccess: (saved) => {
      const kind = noticeKind(saved.status);
      queryClient.invalidateQueries({ queryKey: ['events-admin'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      goToProgram(kind ? { id: saved._id, title: saved.title, kind } : undefined);
    },
    onError: (error) => {
      // 409 = the event changed meanwhile (e.g. it was cancelled); reload it so the form locks itself.
      if (error instanceof ApiError && error.status === 409) {
        queryClient.invalidateQueries({ queryKey: ['events-admin'] });
      }
    },
  });

  const onSubmit = (v: EventFormValues) =>
    mutation.mutate({
      title: v.title,
      description: v.description,
      day: v.day,
      startTime: v.startTime,
      endTime: v.endTime,
      location: v.location,
      status: v.status,
      performerIds: v.performerIds,
      tagIds: v.tagIds,
    });

  // Zrušenou akci nelze upravovat – zrušení řeší samostatný proces (US5) a úprava ho nesmí obejít.
  const isCancelled = existing?.status === 'cancelled';
  const busy =
    mutation.isPending ||
    festivalConfig.isLoading ||
    !festivalConfig.data ||
    (isEdit && eventsQuery.isLoading) ||
    isCancelled;

  if (notFound) {
    return (
      <>
        <h1 className="mb-4 text-2xl font-bold">Upravit akci</h1>
        <Card className="max-w-2xl">
          <FormMessage kind="error">Akce nebyla nalezena, možná už byla smazána.</FormMessage>
          <Link to="/admin/program" className="mt-4 inline-block text-sm text-accent underline">
            Zpět na program
          </Link>
        </Card>
      </>
    );
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">{isEdit ? 'Upravit akci' : 'Nová akce'}</h1>
        <Link to="/admin/program" className="text-sm text-muted hover:text-text">
          Zpět na program
        </Link>
      </div>
      <Card className="max-w-2xl">
        {festivalConfig.error && (
          <div className="mb-4">
            <FormMessage kind="error">
              Termín festivalu se nepodařilo načíst. {festivalConfig.error.message}
            </FormMessage>
          </div>
        )}
        <form
          noValidate
          onSubmit={handleSubmit(onSubmit)}
          onChange={() => mutation.isSuccess && mutation.reset()}
          className="flex flex-col gap-4"
        >
          {isCancelled && (
            <FormMessage kind="error">
              Akce je zrušená, a proto ji nelze upravit.
              {existing?.cancellationReason ? ` Důvod zrušení: ${existing.cancellationReason}` : ''}
            </FormMessage>
          )}
          <RequiredNote />
          <Field label="Název akce" required error={errors.title?.message}>
            <input className={inputClass} disabled={busy} aria-required="true" {...register('title')} />
          </Field>
          <Field label="Popis" required error={errors.description?.message}>
            <textarea rows={4} className={inputClass} disabled={busy} aria-required="true" {...register('description')} />
          </Field>
          <Field
            label="Datum"
            required
            error={errors.day?.message}
            hint={
              festivalConfig.data
                ? `Festival probíhá ${formatFestivalDateRange(festivalConfig.data)}`
                : 'Načítání termínu festivalu…'
            }
          >
            <input
              type="date"
              min={festivalConfig.data?.startDate}
              max={festivalConfig.data?.endDate}
              className={inputClass}
              disabled={busy}
              aria-required="true"
              {...register('day')}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Začátek" required error={errors.startTime?.message}>
              <input type="time" className={inputClass} disabled={busy} aria-required="true" {...register('startTime')} />
            </Field>
            <Field label="Konec" required error={errors.endTime?.message}>
              <input type="time" className={inputClass} disabled={busy} aria-required="true" {...register('endTime')} />
            </Field>
          </div>
          <Field label="Místo konání" required error={errors.location?.message} hint="Např. Main stage, Workshopový sál">
            <input className={inputClass} disabled={busy} aria-required="true" {...register('location')} />
          </Field>
          <Field label="Stav" error={errors.status?.message}>
            <select className={inputClass} disabled={busy} {...register('status')}>
              <option value="draft">Koncept (návštěvníci ho nevidí)</option>
              <option value="published">Publikováno</option>
            </select>
          </Field>
          <Controller
            control={control}
            name="performerIds"
            render={({ field }) => (
              <CheckboxGroup
                legend="Účinkující"
                options={(performers.data ?? []).map((p) => ({ id: p._id, label: p.name }))}
                value={field.value}
                onChange={field.onChange}
                disabled={busy}
                isLoading={performers.isLoading}
                error={performers.error ? 'Účinkující se nepodařilo načíst' : undefined}
                empty={
                  <>
                    Zatím nejsou vytvoření účinkující.{' '}
                    <Link to="/admin/ucinkujici/novy" className="text-accent underline">
                      Vytvořit
                    </Link>
                  </>
                }
              />
            )}
          />
          <Controller
            control={control}
            name="tagIds"
            render={({ field }) => (
              <TagPicker
                legend="Tagy"
                tags={tags.data ?? []}
                value={field.value}
                onChange={field.onChange}
                disabled={busy}
                isLoading={tags.isLoading}
                error={tags.error ? 'Tagy se nepodařilo načíst' : undefined}
              />
            )}
          />
          {/* For a cancelled event the banner at the top already explains why saving is not possible. */}
          {mutation.error && !isCancelled && <FormMessage kind="error">{mutation.error.message}</FormMessage>}
          <button type="submit" className={`${buttonClass} self-start`} disabled={busy}>
            {mutation.isPending ? 'Ukládám...' : isEdit ? 'Uložit změny' : 'Vytvořit akci'}
          </button>
        </form>
        {existing?.status === 'published' && (
          <div className="mt-6 border-t border-border pt-4">
            <h2 className="text-sm font-bold">Zrušení akce</h2>
            <p className="mt-1 text-xs text-muted">
              Zrušená akce zůstane v programu označená a nepůjde ji dál upravovat.
            </p>
            <button
              type="button"
              className="mt-2 rounded-lg border border-red-500/60 px-3 py-1.5 text-sm text-red-400 hover:bg-red-500/10"
              onClick={() => setShowCancel(true)}
            >
              Zrušit akci
            </button>
          </div>
        )}
      </Card>
      {showCancel && existing && (
        <CancelEventDialog
          eventId={existing._id}
          eventTitle={existing.title}
          onClose={() => setShowCancel(false)}
          onCancelled={() => goToProgram({ id: existing._id, title: existing.title, kind: 'cancelled' })}
        />
      )}
    </>
  );
}