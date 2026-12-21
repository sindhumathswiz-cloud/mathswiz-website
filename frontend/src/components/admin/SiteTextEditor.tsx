'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { ExternalLink, Loader2, Send, Save } from 'lucide-react';
import toast from 'react-hot-toast';

/**
 * The website editor: the wording of each public page and the sign-in screens (fields and defaults:
 * lib/site-text.ts). Save keeps a change on this staging site, where it shows at once; Publish to live copies the
 * page's saved text to the live site. On the live site the editor only shows the text.
 */

interface Field { name: string; label: string; kind: 'line' | 'text' | 'list' | 'pairs'; hint?: string; original: string }
interface Page { key: string; title: string; path: string; note?: string; fields: Field[]; saved: Record<string, string>; savedAt: string | null; live: Record<string, string> | null }
interface Listing { role: 'live' | 'staging'; canPublish: boolean; liveError: string | null; pages: Page[] }

const KIND_HINT: Record<Field['kind'], string | undefined> = {
  line: undefined,
  text: undefined,
  list: 'One item per line.',
  pairs: 'Leave a blank line between items. The first line of each is its heading.',
};

// What a field shows: its saved edit, or the built-in wording.
const shown = (page: Page) => Object.fromEntries(page.fields.map((f) => [f.name, page.saved[f.name] ?? f.original]));
// The edits a set of values makes: only the fields that differ from the built-in wording.
const editsIn = (page: Page, values: Record<string, string>) =>
  Object.fromEntries(page.fields.flatMap((f) => {
    const v = (values[f.name] ?? '').replace(/\r\n/g, '\n').trim();
    return v && v !== f.original ? [[f.name, v]] : [];
  }));
const same = (a: Record<string, string>, b: Record<string, string>) =>
  Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]);

export function SiteTextEditor() {
  const uid = useId();
  const [listing, setListing] = useState<Listing | null>(null);
  const [loadError, setLoadError] = useState('');
  const [current, setCurrent] = useState('home');
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({});
  const [busy, setBusy] = useState<'save' | 'publish' | null>(null);

  async function load() {
    setLoadError('');
    try {
      const res = await fetch('/api/admin/site-text', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'The website text could not load.');
      setListing(json);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'The website text could not load.');
    }
  }
  useEffect(() => { load(); }, []);

  const page = listing?.pages.find((p) => p.key === current);
  const values = useMemo(() => (page ? { ...shown(page), ...drafts[page.key] } : {}), [page, drafts]);
  const readOnly = listing?.role !== 'staging';

  if (loadError) {
    return (
      <div className="dashboard-empty" role="alert">
        <p>{loadError}</p>
        <button type="button" onClick={load} className="app-secondary mt-4">Try again</button>
      </div>
    );
  }
  if (!listing || !page) return <div className="dashboard-empty" role="status"><Loader2 className="mx-auto animate-spin" aria-label="Loading the website text" /></div>;

  const status = (p: Page) => {
    const unsaved = !!drafts[p.key] && !same(editsIn(p, { ...shown(p), ...drafts[p.key] }), p.saved);
    if (unsaved) return 'Not saved';
    if (p.live && !same(p.saved, p.live)) return 'Not on live yet';
    return null;
  };
  const unsaved = status(page) === 'Not saved';
  const onLive = !!page.live && same(page.saved, page.live);

  async function save() {
    if (!page) return;
    setBusy('save');
    try {
      const res = await fetch(`/api/admin/site-text/${page.key}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: editsIn(page, values) }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'The page could not be saved.');
      setListing((l) => l && { ...l, pages: l.pages.map((p) => (p.key === page.key ? { ...p, saved: json.saved, savedAt: json.savedAt } : p)) });
      setDrafts((d) => { const next = { ...d }; delete next[page.key]; return next; });
      toast.success(`${page.title} saved on staging`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The page could not be saved.');
    } finally {
      setBusy(null);
    }
  }

  async function publish() {
    if (!page || !window.confirm(`Publish the ${page.title} text to the live site? Visitors see it straight away.`)) return;
    setBusy('publish');
    try {
      const res = await fetch(`/api/admin/site-text/${page.key}/publish`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'The page could not be published.');
      setListing((l) => l && { ...l, pages: l.pages.map((p) => (p.key === page.key ? { ...p, live: json.live } : p)) });
      toast.success(`${page.title} is live`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The page could not be published.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <nav aria-label="Pages" className="today-panel h-fit">
        <ul className="grid gap-1">
          {listing.pages.map((p) => {
            const note = status(p);
            return (
              <li key={p.key}>
                <button
                  type="button"
                  onClick={() => setCurrent(p.key)}
                  aria-current={p.key === current ? 'page' : undefined}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-[var(--radius-control)] px-3 text-left text-sm font-bold text-foreground hover:bg-surface-muted aria-[current=page]:bg-surface-muted focus-visible:outline-2 focus-visible:outline-focus"
                >
                  {p.title}
                  {note && <span className="text-xs font-normal text-muted-ink">{note}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <section className="today-panel" aria-labelledby={`${uid}-title`}>
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border-subtle pb-5">
          <div className="grid gap-1">
            <h2 id={`${uid}-title`} className="text-xl font-bold text-foreground">{page.title}</h2>
            <p className="text-sm text-muted-ink">
              {readOnly
                ? 'This is the live site. Change the text on the staging site, then publish it from there.'
                : onLive ? 'Saved here and on the live site.' : page.live ? 'Saved here. The live site still shows the earlier text.' : 'Saved here.'}
            </p>
            {page.note && <p className="text-sm text-muted-ink">{page.note}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={page.path} target="_blank" rel="noopener noreferrer" className="app-secondary"><ExternalLink className="h-4 w-4" aria-hidden />View page</a>
            {!readOnly && (
              <>
                <button type="button" onClick={save} disabled={!unsaved || !!busy} className="app-primary">
                  {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
                  {busy === 'save' ? 'Saving…' : 'Save'}
                </button>
                <button type="button" onClick={publish} disabled={unsaved || onLive || !listing.canPublish || !!busy} className="app-secondary" title={unsaved ? 'Save the page first' : undefined}>
                  {busy === 'publish' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
                  {busy === 'publish' ? 'Publishing…' : 'Publish to live'}
                </button>
              </>
            )}
          </div>
        </header>
        {!readOnly && listing.liveError && <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-400">{listing.liveError}</p>}

        <div className="mt-6 grid gap-6">
          {page.fields.map((field) => {
            const id = `${uid}-${page.key}-${field.name}`;
            const hint = [field.hint, KIND_HINT[field.kind], field.original ? 'Leave empty to go back to the original wording.' : undefined].filter(Boolean).join(' ');
            const value = values[field.name] ?? '';
            const onChange = (v: string) => setDrafts((d) => ({ ...d, [page.key]: { ...d[page.key], [field.name]: v } }));
            return (
              <div key={field.name}>
                <label htmlFor={id} className="mb-1.5 block text-sm font-bold text-foreground">{field.label}</label>
                {field.kind === 'line' ? (
                  <input id={id} value={value} onChange={(e) => onChange(e.target.value)} readOnly={readOnly} className="app-field" aria-describedby={hint ? `${id}-hint` : undefined} />
                ) : (
                  <textarea
                    id={id}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    readOnly={readOnly}
                    rows={Math.min(16, Math.max(field.kind === 'text' ? 2 : 4, value.split('\n').length + 1))}
                    className="app-field py-2.5 leading-relaxed"
                    aria-describedby={hint ? `${id}-hint` : undefined}
                  />
                )}
                {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-muted-ink">{hint}</p>}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
