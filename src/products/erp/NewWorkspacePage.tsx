import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { OwnerOnly } from '@/auth/RequireProduct';
import { PageHeader } from '@/components/Layout';
import { Button, Card, ErrorBox, Field, Input, SecretBox, Select } from '@/components/ui';
import { fmtDate } from '@/lib/format';
import { erp, monthsFromNow } from './api';
import { PlanBadge, useErpOperator } from './common';
import { PLAN_IDS, PLAN_LABELS, type BillingInterval, type CreateOperatorWorkspaceResult, type PlanId } from './types';

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);

export function NewWorkspacePage() {
  const { isOwner } = useErpOperator();
  const [f, setF] = useState({
    workspaceName: '', workspaceSlug: '', currency: 'PKR', timezone: 'Asia/Karachi',
    ownerName: '', ownerEmail: '', ownerPassword: '',
    planId: 'starter' as PlanId, billingInterval: 'month' as BillingInterval, licenceMonths: 0,
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<CreateOperatorWorkspaceResult | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setDone(
        await erp.createWorkspace({
          workspaceName: f.workspaceName.trim(),
          workspaceSlug: f.workspaceSlug,
          currency: f.currency.trim().toUpperCase(),
          timezone: f.timezone.trim(),
          ownerName: f.ownerName.trim(),
          ownerEmail: f.ownerEmail.trim(),
          ownerPassword: f.ownerPassword || undefined,
          planId: f.planId,
          billingInterval: f.billingInterval,
          licenceExpiresAt: f.licenceMonths ? monthsFromNow(f.licenceMonths) : undefined,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  if (!isOwner) return <OwnerOnly isOwner={false}>{null}</OwnerOnly>;

  if (done) {
    const w = done.workspace;
    return (
      <>
        <PageHeader title="Workspace created" />
        <Card className="max-w-xl">
          <div className="space-y-4">
            <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-sm">
              <dt className="text-slate-500">Workspace</dt><dd className="font-semibold">{w.name} <span className="text-slate-400 font-normal">{w.slug}</span></dd>
              <dt className="text-slate-500">Plan</dt><dd><PlanBadge plan={w.planId} /></dd>
              <dt className="text-slate-500">Owner login</dt><dd>{w.ownerEmail ?? f.ownerEmail}</dd>
              <dt className="text-slate-500">Licence until</dt><dd>{w.licenceExpiresAt ? fmtDate(w.licenceExpiresAt) : 'No expiry'}</dd>
            </dl>
            {done.temporaryPassword ? (
              <SecretBox label="Owner password" value={done.temporaryPassword} />
            ) : !done.ownerCreated ? (
              <p className="text-sm text-slate-600 bg-slate-50 rounded-lg p-3">
                This email already had an ERP account. It keeps its own password and is now owner of this workspace too.
              </p>
            ) : (
              <p className="text-sm text-slate-600">The owner signs in with the password you set.</p>
            )}
            <div className="flex gap-2">
              <Link to={`/erp/workspaces/${w.id}`}><Button>Open workspace</Button></Link>
              <Link to="/erp/workspaces"><Button variant="secondary">All workspaces</Button></Link>
            </div>
          </div>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="New ERP workspace" subtitle="Creates the workspace and its owner login, on the plan you choose" />
      <form onSubmit={submit} className="grid lg:grid-cols-2 gap-6 max-w-5xl">
        <Card title="Workspace">
          <div className="space-y-4">
            <Field label="Business name *">
              <Input
                required
                value={f.workspaceName}
                onChange={(e) => {
                  set('workspaceName', e.target.value);
                  if (!slugTouched) set('workspaceSlug', slugify(e.target.value));
                }}
              />
            </Field>
            <Field label="Address (slug) *" hint="Lowercase letters, numbers, hyphens. Used when signing in.">
              <Input
                required
                minLength={3}
                maxLength={48}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                value={f.workspaceSlug}
                onChange={(e) => { setSlugTouched(true); set('workspaceSlug', e.target.value.toLowerCase()); }}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Currency"><Input maxLength={3} value={f.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></Field>
              <Field label="Timezone"><Input value={f.timezone} onChange={(e) => set('timezone', e.target.value)} /></Field>
            </div>
          </div>
        </Card>
        <div className="space-y-6">
          <Card title="Owner login">
            <div className="space-y-4">
              <Field label="Owner name *"><Input required value={f.ownerName} onChange={(e) => set('ownerName', e.target.value)} /></Field>
              <Field label="Login email *" hint="If this email already has an ERP account, it becomes owner of this workspace too and keeps its password.">
                <Input required type="email" value={f.ownerEmail} onChange={(e) => set('ownerEmail', e.target.value)} />
              </Field>
              <Field label="Password" hint="Only for a new account. Empty = a strong password is generated and shown once. Min 10 characters.">
                <Input type="text" minLength={10} autoComplete="off" value={f.ownerPassword} onChange={(e) => set('ownerPassword', e.target.value)} />
              </Field>
            </div>
          </Card>
          <Card title="Plan & licence">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Plan">
                  <Select value={f.planId} onChange={(e) => set('planId', e.target.value as PlanId)}>
                    {PLAN_IDS.map((p) => <option key={p} value={p}>{PLAN_LABELS[p]}</option>)}
                  </Select>
                </Field>
                <Field label="Billing">
                  <Select value={f.billingInterval} onChange={(e) => set('billingInterval', e.target.value as BillingInterval)}>
                    <option value="month">Monthly</option>
                    <option value="year">Annual</option>
                  </Select>
                </Field>
              </div>
              <Field label="Licence" hint="After the date: 7 grace days, then read-only until renewed.">
                <Select value={f.licenceMonths} onChange={(e) => set('licenceMonths', Number(e.target.value))}>
                  <option value={0}>No expiry</option>
                  {[1, 3, 6, 12].map((m) => <option key={m} value={m}>{m} month{m > 1 ? 's' : ''}</option>)}
                </Select>
              </Field>
            </div>
          </Card>
          <ErrorBox>{error}</ErrorBox>
          <Button type="submit" disabled={busy} className="w-full">{busy ? 'Creating…' : 'Create workspace'}</Button>
        </div>
      </form>
    </>
  );
}
