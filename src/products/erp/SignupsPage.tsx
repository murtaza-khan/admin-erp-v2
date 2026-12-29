import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Select } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { useAsync } from '@/lib/useAsync';
import { daysLeft, fmtDate } from '@/lib/format';
import { erp } from './api';
import type { OperatorWorkspaceRow, SignupPolicy } from './types';

/** Whether anyone may sign up on the ERP, a new signup's trial, and the licences ending soon. */
export function SignupsPage() {
  const { erp: session } = useAuth();
  const isOwner = session?.operator.role === 'owner';
  const policy = useAsync(() => erp.signupPolicy(), []);
  const ending = useAsync(() => endingSoon(), []);
  const [mode, setMode] = useState<SignupPolicy['mode']>('open');
  const [trial, setTrial] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!policy.data) return;
    setMode(policy.data.mode);
    setTrial(policy.data.trialDays == null ? '' : String(policy.data.trialDays));
  }, [policy.data]);

  async function save() {
    setBusy(true); setError(null); setSaved(false);
    try {
      await erp.setSignupPolicy({ mode, trialDays: trial.trim() === '' ? null : Number(trial) });
      setSaved(true);
      await policy.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  if (policy.loading && !policy.data) return <Loading />;
  return (
    <>
      <PageHeader title="Signups & trials" subtitle="Who can create an ERP workspace, and how long it runs before it needs a licence." />
      <ErrorBox>{policy.error ?? error}</ErrorBox>
      {saved && <p className="text-sm text-green-700 mb-3">Saved. Applies to the next signup.</p>}
      <Card title="Public signup" className="mb-6">
        <div className="grid md:grid-cols-2 gap-4 max-w-2xl">
          <Field label="Signup form" hint="Closed: the ERP's “Create a workspace” form is refused. You create accounts from Workspaces → New.">
            <Select value={mode} disabled={!isOwner || busy} onChange={(e) => setMode(e.target.value as SignupPolicy['mode'])}>
              <option value="open">Open to anyone</option>
              <option value="closed">Closed (we create accounts)</option>
            </Select>
          </Field>
          <Field label="Trial days for a new signup" hint="1–90. The licence ends after this; the usual grace and read-only rules follow. Empty = no end date.">
            <Input type="number" min={1} max={90} value={trial} disabled={!isOwner || busy} onChange={(e) => setTrial(e.target.value)} placeholder="No trial end" />
          </Field>
        </div>
        {isOwner && <div className="mt-4"><Button disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</Button></div>}
      </Card>
      <Card title="Licences ending in the next 14 days, or ended">
        <ErrorBox>{ending.error}</ErrorBox>
        {ending.loading && !ending.data ? <Loading /> : (ending.data ?? []).length === 0 ? (
          <p className="text-sm text-slate-500">None.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr><th className="pb-2 font-medium">Workspace</th><th className="pb-2 font-medium">Owner</th><th className="pb-2 font-medium">Plan</th><th className="pb-2 font-medium">Signed up</th><th className="pb-2 font-medium">Licence ends</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(ending.data ?? []).map((w) => {
                const d = daysLeft(w.licenceExpiresAt!);
                return (
                  <tr key={w.id}>
                    <td className="py-2"><Link className="underline" to={`/erp/workspaces/${w.id}`}>{w.name}</Link></td>
                    <td className="py-2 text-slate-600">{w.ownerEmail ?? '—'}</td>
                    <td className="py-2 capitalize">{w.planId}</td>
                    <td className="py-2 text-slate-600">{fmtDate(w.createdAt)}</td>
                    <td className="py-2">{fmtDate(w.licenceExpiresAt)} {d < 0 ? <Badge tone="red">ended {-d}d ago</Badge> : <Badge tone="orange">{d}d left</Badge>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}

/** Every workspace page (100 a page), keeping those whose licence ends within 14 days. */
async function endingSoon(): Promise<OperatorWorkspaceRow[]> {
  const out: OperatorWorkspaceRow[] = [];
  const horizon = Date.now() + 14 * 86_400_000;
  for (let page = 1; page <= 20; page++) {
    const res = await erp.listWorkspaces({ page, limit: 100 });
    for (const w of res.items) {
      if (w.licenceExpiresAt && new Date(w.licenceExpiresAt).getTime() <= horizon) out.push(w);
    }
    if (page * 100 >= res.meta.total) break;
  }
  return out.sort((a, b) => a.licenceExpiresAt!.localeCompare(b.licenceExpiresAt!));
}
