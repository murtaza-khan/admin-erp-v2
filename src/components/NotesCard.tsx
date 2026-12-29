import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { Badge, Button, Card, ErrorBox, Input, Textarea } from './ui';
import { fmtDateTime } from '@/lib/format';

export interface NoteView {
  id: string;
  text: string;
  author: string;
  at: string;
  canDelete: boolean;
}

/**
 * Operators' own support notes and tags for one customer. The customer never
 * sees them. Any operator may write; the author or an owner may delete.
 */
export function NotesCard({
  notes, tags, onAdd, onDelete, onSetTags, className,
}: {
  notes: NoteView[];
  tags: string[];
  onAdd: (text: string) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
  onSetTags: (tags: string[]) => Promise<unknown>;
  className?: string;
}) {
  const [text, setText] = useState('');
  const [tag, setTag] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={`Support notes · ${notes.length}`} className={className}>
      <ErrorBox>{error}</ErrorBox>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="text-sm text-slate-500">Tags:</span>
        {tags.length === 0 && <span className="text-sm text-slate-400">none</span>}
        {tags.map((t) => (
          <span key={t} className="inline-flex items-center gap-1">
            <Badge tone="blue">{t}</Badge>
            <button type="button" aria-label={`Remove tag ${t}`} disabled={busy} className="text-slate-400 hover:text-red-600"
                    onClick={() => void run(() => onSetTags(tags.filter((x) => x !== t)))}>
              <X size={13} />
            </button>
          </span>
        ))}
        <form className="flex gap-2" onSubmit={async (e) => {
          e.preventDefault();
          const t = tag.trim();
          if (!t || tags.includes(t)) return;
          if (await run(() => onSetTags([...tags, t]))) setTag('');
        }}>
          <Input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="Add tag (e.g. VIP)" maxLength={30} className="w-40 py-1" />
          <Button variant="secondary" disabled={busy || !tag.trim() || tags.length >= 10}>Add</Button>
        </form>
      </div>

      <form className="flex flex-col gap-2 mb-4" onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        if (await run(() => onAdd(text.trim()))) setText('');
      }}>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={2000}
                  placeholder="Write a note for the team (the customer never sees it)…" />
        <div><Button disabled={busy || !text.trim()}>Add note</Button></div>
      </form>

      {notes.length === 0 ? (
        <p className="text-sm text-slate-500">No notes yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {notes.map((n) => (
            <li key={n.id} className="py-2 flex gap-3">
              <div className="flex-1">
                <p className="text-sm text-slate-800 whitespace-pre-wrap">{n.text}</p>
                <p className="text-xs text-slate-400 mt-0.5">{n.author} · {fmtDateTime(n.at)}</p>
              </div>
              {n.canDelete && (
                <button type="button" aria-label="Delete note" disabled={busy} className="text-slate-400 hover:text-red-600 self-start"
                        onClick={() => { if (confirm('Delete this note?')) void run(() => onDelete(n.id)); }}>
                  <Trash2 size={15} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
