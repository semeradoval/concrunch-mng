import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteEvent, getEventsAdmin } from '@/api/events';
import { dayLabel } from '@/features/program/mapEvent';
import { CancelEventDialog } from './events/CancelEventDialog';
import { EventNoticeMessage } from './events/EventNoticeMessage';
import type { EventNotice, EventNoticeState } from './events/eventNotice';
import {
  createTag,
  deleteTag,
  deleteMerchant,
  deletePerformer,
  getMerchantsAdmin,
  getPerformersAdmin,
  getTags,
  updateTag,
} from '@/api/catalog';
import { deleteNews, getNewsAdmin, withdrawNews } from '@/api/news';
import { TagChip } from '@/components/ui/TagChip';
import { TagFilter } from '@/components/ui/TagFilter';
import { filterByTags, tagsOf, uniqueTags } from '@/lib/tags';
import type { ApiEvent, ApiTag } from '@/types/api';
import { AdminListPage } from './AdminListPage';

const tagCell = (item: { tagIds?: (ApiTag | null)[] }) => {
  const tags = tagsOf(item);
  return tags.length ? (
    <span className="flex flex-wrap gap-1">
      {tags.map((t) => (
        <TagChip key={t._id} tag={t} />
      ))}
    </span>
  ) : (
    '—'
  );
};

const statusCell = (e: ApiEvent) =>
  e.status === 'cancelled' ? (
    <span className="text-red-400">
      Zrušeno
      {e.cancellationReason && <span className="block text-xs text-muted">{e.cancellationReason}</span>}
    </span>
  ) : e.status === 'published' ? (
    'Publikováno'
  ) : (
    'Koncept'
  );

export function AdminProgramPage() {
  const queryClient = useQueryClient();
  const events = useQuery({ queryKey: ['events-admin'], queryFn: getEventsAdmin });
  const remove = useMutation({
    mutationFn: deleteEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events-admin'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [cancelling, setCancelling] = useState<{ id: string; title: string } | null>(null);
  // Potvrzení po uložení nebo zrušení akce, u zveřejněné i s nabídkou aktuality (BUC US4 a US5, krok 10).
  // Z formuláře akce přijde ve stavu navigace.
  const location = useLocation();
  const navigate = useNavigate();
  const incomingNotice = (location.state as EventNoticeState | null)?.eventNotice ?? null;
  const [notice, setNotice] = useState<EventNotice | null>(incomingNotice);
  // Stav z historie smažeme, aby se potvrzení po obnovení stránky nebo návratu neukázalo znovu.
  useEffect(() => {
    if (incomingNotice) navigate(location.pathname, { replace: true, state: null });
  }, [incomingNotice, location.pathname, navigate]);
  // Uložení i zrušení se potvrzuje níž na stránce, hláška nahoře by jinak zůstala mimo obrazovku.
  const noticeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView({ block: 'center' });
  }, [notice]);
  const all = events.data ?? [];
  const rows = filterByTags(all, selectedTags).map((e) => ({
    id: e._id,
    editTo: `/admin/program/${e._id}`,
    // U zveřejněné akce je místo Smazat tlačítko Zrušit.
    hideDelete: e.status === 'published',
    // Zrušit jde jen zveřejněná akce (koncept se maže / zveřejňuje, zrušená už je zrušená).
    actions:
      e.status === 'published' ? (
        <button
          type="button"
          className="text-red-400 hover:underline"
          onClick={() => setCancelling({ id: e._id, title: e.title })}
        >
          Zrušit
        </button>
      ) : undefined,
    cells: [
      `${dayLabel(e.day.slice(0, 10))} ${e.startTime}–${e.endTime}`,
      e.status === 'cancelled' ? (
        <span className="line-through text-muted">{e.title}</span>
      ) : (
        e.title
      ),
      e.location,
      statusCell(e),
      e.performerIds.map((p) => p.name).join(', ') || '—',
      tagCell(e),
    ],
  }));

  return (
    <>
      {notice && (
        <div ref={noticeRef} className="mb-4">
          <EventNoticeMessage notice={notice} />
        </div>
      )}
      <AdminListPage
        title="Program"
        addLabel="Přidat akci"
        addTo="/admin/program/novy"
        columns={['Čas', 'Název', 'Místo', 'Stav', 'Účinkující', 'Tagy']}
        filter={<TagFilter tags={uniqueTags(all)} value={selectedTags} onChange={setSelectedTags} />}
        rows={rows}
        isLoading={events.isLoading}
        error={events.error?.message || remove.error?.message}
        onDelete={(id) => remove.mutate(id)}
        deletingId={remove.isPending ? (remove.variables ?? null) : null}
      />
      {cancelling && (
        <CancelEventDialog
          eventId={cancelling.id}
          eventTitle={cancelling.title}
          onClose={() => setCancelling(null)}
          onCancelled={() => setNotice({ ...cancelling, kind: 'cancelled' })}
        />
      )}
    </>
  );
}

export function AdminPerformersPage() {
  const queryClient = useQueryClient();
  const performers = useQuery({ queryKey: ['performers-admin'], queryFn: getPerformersAdmin });
  const remove = useMutation({
    mutationFn: deletePerformer,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['performers-admin'] }),
  });

  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const all = performers.data ?? [];
  const rows = filterByTags(all, selectedTags).map((p) => ({
    id: p._id,
    editTo: `/admin/ucinkujici/${p._id}`,
    cells: [p.name, p.bio, p.published ? 'Ano' : 'Ne', tagCell(p)],
  }));

  return (
    <AdminListPage
      title="Účinkující"
      addLabel="Přidat účinkujícího"
      addTo="/admin/ucinkujici/novy"
      columns={['Jméno', 'Popis', 'Zveřejněno', 'Tagy']}
      filter={<TagFilter tags={uniqueTags(all)} value={selectedTags} onChange={setSelectedTags} />}
      rows={rows}
      isLoading={performers.isLoading}
      error={performers.error?.message || remove.error?.message}
      onDelete={(id) => remove.mutate(id)}
      deletingId={remove.isPending ? (remove.variables ?? null) : null}
    />
  );
}

export function AdminMerchantsPage() {
  const queryClient = useQueryClient();
  const merchants = useQuery({ queryKey: ['merchants'], queryFn: getMerchantsAdmin });
  const remove = useMutation({
    mutationFn: deleteMerchant,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['merchants'] }),
  });

  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const all = merchants.data ?? [];
  const rows = filterByTags(all, selectedTags).map((m) => ({
    id: m._id,
    editTo: `/admin/mista/${m._id}`,
    cells: [m.name, m.description, m.website || '—', m.published ? 'Ano' : 'Ne', tagCell(m)],
  }));

  return (
    <AdminListPage
      title="Místa a prodejci"
      addLabel="Přidat místo / vendora"
      addTo="/admin/mista/novy"
      columns={['Název', 'Popis', 'Web', 'Zveřejněno', 'Tagy']}
      filter={<TagFilter tags={uniqueTags(all)} value={selectedTags} onChange={setSelectedTags} />}
      rows={rows}
      isLoading={merchants.isLoading}
      error={merchants.error?.message || remove.error?.message}
      onDelete={(id) => remove.mutate(id)}
      deletingId={remove.isPending ? (remove.variables ?? null) : null}
    />
  );
}
const TAG_TYPE_LABELS: Record<string, string> = {
  general: 'Obecný',
  event: 'Akce',
  performer: 'Účinkující',
  merchant: 'Místo / vendor',
};

export function AdminTagsPage() {
  const queryClient = useQueryClient();
  const { hasRole } = useAuth();
  const tags = useQuery({ queryKey: ['tags'], queryFn: getTags });
  const [name, setName] = useState('');
  const [type, setType] = useState('general');
  const [color, setColor] = useState('#8b5cf6');
  const [editingId, setEditingId] = useState<string | null>(null);
  const resetForm = () => {
    setName('');
    setType('general');
    setColor('#8b5cf6');
    setEditingId(null);
  };
  const save = useMutation({
    mutationFn: (values: { name: string; type: string; color: string }) =>
      editingId ? updateTag(editingId, values) : createTag(values),
    onSuccess: () => {
      resetForm();
      queryClient.invalidateQueries({ queryKey: ['tags'] });
    },
  });
  const remove = useMutation({
    mutationFn: deleteTag,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tags'] }),
  });

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Tagy</h1>
      <form
        className="mb-6 flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) save.mutate({ name: name.trim(), type, color });
        }}
      >
        <label className="text-sm">
          Název
          <input className="ml-2 rounded-lg border border-border bg-bg px-2 py-1" value={name} maxLength={50} required onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="text-sm">
          Typ
          <select className="ml-2 rounded-lg border border-border bg-bg px-2 py-1" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="general">Obecný</option>
            <option value="event">Akce</option>
            <option value="performer">Účinkující</option>
            <option value="merchant">Místo / vendor</option>
          </select>
        </label>
        <label className="text-sm">
          Barva
          <input className="ml-2 h-9 w-16" type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        </label>
        <button
          className="rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent disabled:opacity-50"
          type="submit"
          disabled={save.isPending || !name.trim()}
        >
          {save.isPending ? 'Ukládám...' : editingId ? 'Uložit' : 'Vytvořit'}
        </button>
        {editingId && (
          <button type="button" className="text-sm text-muted hover:text-text" onClick={resetForm}>
            Zrušit úpravy
          </button>
        )}
      </form>
      {save.error && <p className="mb-3 text-sm text-red-400">{save.error.message}</p>}
      {remove.error && <p className="mb-3 text-sm text-red-400">{remove.error.message}</p>}
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-border"><th className="px-4 py-3">Název</th><th className="px-4 py-3">Typ</th><th className="px-4 py-3">Barva</th><th className="px-4 py-3 text-right">Akce</th></tr></thead>
          <tbody>
            {(tags.data ?? []).map((tag) => (
              <tr key={tag._id} className="border-b border-border last:border-0">
                <td className="px-4 py-3">{tag.name}</td>
                <td className="px-4 py-3">{TAG_TYPE_LABELS[tag.type] ?? tag.type}</td>
                <td className="px-4 py-3"><TagChip tag={tag} /></td>
                <td className="px-4 py-3 text-right">
                  <button className="mr-3 text-accent hover:underline" type="button" onClick={() => { setEditingId(tag._id); setName(tag.name); setType(tag.type); setColor(tag.color); }}>Upravit</button>
                  {hasRole('admin') && (
                    <button className="text-red-400 hover:underline" type="button" onClick={() => window.confirm('Opravdu chcete tag smazat? Odebere se i ze všech akcí, účinkujících a míst.') && remove.mutate(tag._id)}>Smazat</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminNewsPage() {
  const queryClient = useQueryClient();
  const news = useQuery({ queryKey: ['news-admin'], queryFn: getNewsAdmin });
  // Z formuláře přijdou názvy starých novinek, u kterých se po zveřejnění nové nepodařilo zrušit zveřejnění.
  const location = useLocation();
  const navigate = useNavigate();
  const incomingFailed = (location.state as { withdrawFailed?: string[] } | null)?.withdrawFailed;
  const [withdrawFailed] = useState(incomingFailed ?? []);
  useEffect(() => {
    if (incomingFailed) navigate(location.pathname, { replace: true, state: null });
  }, [incomingFailed, location.pathname, navigate]);
  const withdrawFailedMessage = withdrawFailed.length
    ? `Nová novinka je zveřejněná, ale u staré se zveřejnění nepodařilo zrušit: ${withdrawFailed.map((x) => `„${x}“`).join(', ')}. Zrušte ho prosím v seznamu.`
    : undefined;
  const remove = useMutation({
    mutationFn: deleteNews,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['news-admin'] });
      queryClient.invalidateQueries({ queryKey: ['news'] });
    },
  });

  const withdraw = useMutation({
    mutationFn: withdrawNews,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['news-admin'] });
      queryClient.invalidateQueries({ queryKey: ['news'] });
    },
    // 409 (aktualitu mezitím změnil někdo jiný) – načteme aktuální stav, ať seznam sedí.
    onError: () => queryClient.invalidateQueries({ queryKey: ['news-admin'] }),
  });

  const rows = (news.data ?? []).map((n) => ({
    id: n._id,
    editTo: `/admin/novinky/${n._id}`,
    // Zrušit zveřejnění jde jen u zveřejněné aktuality (US6, kroky 11–13).
    actions:
      n.status === 'published' ? (
        <button
          type="button"
          className="text-red-400 hover:underline disabled:opacity-50"
          disabled={withdraw.isPending}
          onClick={() => {
            if (window.confirm(`Zrušit zveřejnění novinky „${n.title}“? Návštěvníci ji přestanou vidět, v administraci zůstane.`)) {
              withdraw.mutate(n._id);
            }
          }}
        >
          Zrušit zveřejnění
        </button>
      ) : undefined,
    cells: [
      n.title,
      n.status === 'published' ? 'Publikováno' : n.status === 'withdrawn' ? 'Zveřejnění zrušeno' : 'Koncept',
      n.status === 'published' && n.publishedAt
        ? new Date(n.publishedAt).toLocaleString('cs-CZ', { dateStyle: 'short', timeStyle: 'short' })
        : '—',
      new Date(n.createdAt).toLocaleDateString('cs-CZ'),
    ],
  }));

  return (
    <AdminListPage
      title="Novinky"
      addLabel="Přidat novinku"
      addTo="/admin/novinky/novy"
      columns={['Nadpis', 'Stav', 'Publikováno', 'Vytvořeno']}
      rows={rows}
      isLoading={news.isLoading}
      error={news.error?.message || remove.error?.message || withdraw.error?.message || withdrawFailedMessage}
      onDelete={(id) => remove.mutate(id)}
      deletingId={remove.isPending ? (remove.variables ?? null) : null}
    />
  );
}