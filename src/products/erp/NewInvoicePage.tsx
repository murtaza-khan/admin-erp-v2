import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { OwnerOnly } from '@/auth/RequireProduct';
import { PageHeader } from '@/components/Layout';
import { Button, Card, ErrorBox, Field, Input, Textarea } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { endOfDayPk, erp, money, parseMoney } from './api';
import { PlanBadge, useErpOperator } from './common';
import type { OperatorWorkspaceRow } from './types';

const today = () => new Date().toISOString().slice(0, 10);
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const startOfDayPk = (yyyyMmDd: string) => new Date(`${yyyyMmDd}T00:00:00+05:00`).toISOString();

/** Picks a workspace by searching; fixed when the page was opened from one. */
function WorkspacePicker({ value, onChange }: { value: OperatorWorkspaceRow | null; onChange: (w: OperatorWorkspaceRow | null) => void }) {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const results = useAsync(
    () => (debounced ? erp.listWorkspaces({ search: debounced, page: 1, limit: 8 }) : Promise.resolve(null)),
    [debounced],
  );
  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2">
        <div>
          <div className="font-medium">{value.name}</div>
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <PlanBadge plan={value.planId} /> {value.billingInterval === 'year' ? 'annual' : 'monthly'} · {value.ownerEmail ?? 'no owner'}
          </div>
        </div>
        <Button type="button" variant="ghost" onClick={() => onChange(null)}>Change</Button>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <Input placeholder="Search workspace name, slug, owner…" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
      {(results.data?.items ?? []).map((w) => (
        <button
          type="button"
          key={w.id}
          className="w-full text-left rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50"
          onClick={() => onChange(w)}
        >
          <span className="font-medium">{w.name}</span> <span className="text-xs text-slate-500">{w.slug}</span>
        </button>
      ))}
    </div>
  );
}

export function NewInvoicePage() {
  const { isOwner } = useErpOperator();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const preset = params.get('workspaceId');
  const [workspace, setWorkspace] = useState<OperatorWorkspaceRow | null>(null);
  const [mode, setMode] = useState<'plan' | 'custom'>('plan');
  const [lines, setLines] = useState([{ description: '', amount: '' }]);
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [dueAt, setDueAt] = useState(inDays(7));
  const [note, setNote] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One key per form: a double click or a retried submit makes one invoice.
  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);

  useEffect(() => {
    if (!preset) return;
    erp.getWorkspace(preset).then((d) => setWorkspace(d.workspace), () => undefined);
  }, [preset]);

  const parsed = lines.map((l) => ({ description: l.description.trim(), amountMinor: parseMoney(l.amount) }));
  const customOk = parsed.every((l) => l.description && l.amountMinor !== null);
  const customTotal = parsed.reduce((sum, l) => sum + (l.amountMinor ?? 0), 0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!workspace) return;
    setBusy(true);
    setError(null);
    try {
      const invoice = await erp.createInvoice({
        workspaceId: workspace.id,
        idempotencyKey,
        ...(mode === 'custom' ? { lines: parsed.map((l) => ({ description: l.description, amountMinor: l.amountMinor ?? 0 })) } : {}),
        ...(periodStart ? { periodStart: startOfDayPk(periodStart) } : {}),
        ...(periodEnd ? { periodEnd: endOfDayPk(periodEnd) } : {}),
        dueAt: endOfDayPk(dueAt),
        ...(note.trim() ? { note: note.trim() } : {}),
        sendEmail,
      });
      nav(`/erp/billing/${invoice.id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  if (!isOwner) return <OwnerOnly isOwner={false}>{null}</OwnerOnly>;

  return (
    <>
      <PageHeader
        title="New invoice"
        subtitle="Mailed to the workspace owner with your payment instructions"
        actions={<Link to="/erp/billing"><Button variant="secondary">Back to billing</Button></Link>}
      />
      <form onSubmit={submit} className="space-y-6 max-w-2xl">
        <Card title="Workspace">
          <WorkspacePicker value={workspace} onChange={setWorkspace} />
        </Card>

        <Card title="What it is for">
          <div className="flex gap-4 text-sm mb-4">
            <label className="flex items-center gap-2">
              <input type="radio" checked={mode === 'plan'} onChange={() => setMode('plan')} /> Current plan, list price
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={mode === 'custom'} onChange={() => setMode('custom')} /> Custom lines
            </label>
          </div>
          {mode === 'plan' ? (
            <p className="text-sm text-slate-600">
              One line for the workspace&apos;s current plan and billing interval at its catalogue price. Enterprise has no
              list price — use custom lines.
            </p>
          ) : (
            <div className="space-y-2">
              {lines.map((l, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    placeholder="Description, e.g. Growth plan — Jan 2027"
                    value={l.description}
                    onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))}
                  />
                  <Input
                    className="max-w-36"
                    placeholder="Amount (Rs)"
                    inputMode="decimal"
                    value={l.amount}
                    onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))}
                  />
                  <Button type="button" variant="ghost" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                    <Trash2 size={16} />
                  </Button>
                </div>
              ))}
              <div className="flex items-center justify-between">
                <Button type="button" variant="secondary" onClick={() => setLines([...lines, { description: '', amount: '' }])} disabled={lines.length >= 20}>
                  <Plus size={16} /> Line
                </Button>
                <span className="text-sm">Total: <b>{money(customTotal)}</b></span>
              </div>
              <p className="text-xs text-slate-500">A negative amount is a discount. The total must be more than zero.</p>
            </div>
          )}
        </Card>

        <Card title="Dates and note">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Period from (optional)"><Input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} /></Field>
            <Field label="Period to (optional)"><Input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} /></Field>
            <Field label="Due"><Input type="date" min={today()} value={dueAt} onChange={(e) => setDueAt(e.target.value)} required /></Field>
          </div>
          <div className="mt-4">
            <Field label="Note on the invoice (optional)">
              <Textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} /> Email it to the workspace owner now
          </label>
        </Card>

        <ErrorBox>{error}</ErrorBox>
        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={busy || !workspace || (mode === 'custom' && (!customOk || customTotal <= 0)) || (!!periodStart && !!periodEnd && periodStart > periodEnd)}
          >
            {busy ? 'Creating…' : 'Create invoice'}
          </Button>
          <Button type="button" variant="secondary" onClick={() => nav(-1)}>Cancel</Button>
        </div>
      </form>
    </>
  );
}
