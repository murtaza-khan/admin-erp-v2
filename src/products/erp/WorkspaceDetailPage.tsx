import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, CalendarPlus, CheckCircle2, KeyRound, Pencil } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, SecretBox, Select, Textarea } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { ago, fmtDate, fmtDateTime, toDateInput } from '@/lib/format';
import { endOfDayPk, erp, money } from './api';
import { LicenceCell, PlanBadge, StatusBadge, useAction, useErpOperator } from './common';
import { DecideDialog } from './UpgradeRequestsPage';
import { HisabixLinkCard } from './HisabixLinkCard';
import { InvoiceTable } from './BillingPage';
import { DailyBars } from '@/components/DailyBars';
import { NotesCard } from '@/components/NotesCard';
import {
  LIMIT_LABELS,
  PLAN_IDS,
  PLAN_LABELS,
  SUBSCRIPTION_STATUSES,
  type BillingInterval,
  type OperatorWorkspaceDetail,
  type OperatorWorkspaceMember,
  type PlanId,
  type SubscriptionStatus,
  type UpdateOperatorSubscriptionInput,
  type UpgradeRequest,
  type UsageMetricSnapshot,
} from './types';

type Dialog =
  | { kind: 'suspend' }
  | { kind: 'subscription' }
  | { kind: 'password'; member: OperatorWorkspaceMember; password?: string }
  | { kind: 'user-status'; member: OperatorWorkspaceMember }
  | { kind: 'decide'; request: UpgradeRequest; decision: 'approved' | 'rejected' }
  | null;

export function WorkspaceDetailPage() {
  const { id = '' } = useParams();
  const { isOwner } = useErpOperator();
  const { data, error, loading, reload } = useAsync(() => erp.getWorkspace(id), [id]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const action = useAction(reload);

  /** Run a change; close the dialog on success. */
  async function act(fn: () => Promise<unknown>) {
    let ok = false;
    await action.run(async () => {
      await fn();
      ok = true;
    });
    if (ok) setDialog(null);
  }

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox>{error ?? 'Not found'}</ErrorBox>;
  const { workspace: w, usage, members, recentActivity, pendingUpgradeRequest } = data;

  return (
    <>
      <Link to="/erp/workspaces" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 mb-3">
        <ArrowLeft size={15} /> Workspaces
      </Link>
      <PageHeader
        title={w.name}
        subtitle={`${w.slug} · ${w.currency} · ${w.timezone} · created ${fmtDate(w.createdAt)}`}
        actions={
          isOwner &&
          (w.status === 'suspended' ? (
            <Button disabled={action.busy} onClick={() => act(() => erp.setStatus(w.id, { status: 'active' }))}>
              <CheckCircle2 size={16} /> Unsuspend
            </Button>
          ) : (
            <Button variant="danger" onClick={() => setDialog({ kind: 'suspend' })}>
              <Ban size={16} /> Suspend
            </Button>
          ))
        }
      />
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <StatusBadge status={w.status} />
        <PlanBadge plan={w.planId} />
        {w.hisabixIncluded && <Badge tone="blue">Hisabix included</Badge>}
      </div>
      <div className="mb-4"><ErrorBox>{action.error}</ErrorBox></div>
      {w.status === 'suspended' && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <b>Suspended.</b> Nobody in this workspace can sign in or use the API (within about 30 seconds of the change).
          {w.suspendedReason && <> Reason shown to them: “{w.suspendedReason}”.</>}
        </div>
      )}

      <div className="grid xl:grid-cols-3 gap-6">
        <Card
          title="Plan & licence"
          actions={isOwner && <Button variant="ghost" onClick={() => setDialog({ kind: 'subscription' })}><Pencil size={15} /> Edit</Button>}
        >
          <dl className="grid grid-cols-[120px_1fr] gap-y-2 text-sm mb-4">
            <dt className="text-slate-500">Plan</dt><dd><PlanBadge plan={w.planId} /></dd>
            <dt className="text-slate-500">Billing</dt><dd>{w.billingInterval === 'year' ? 'Annual' : 'Monthly'}</dd>
            <dt className="text-slate-500">Subscription</dt>
            <dd>{w.subscriptionStatus === 'active' ? 'Active' : <span className="text-red-600 capitalize">{w.subscriptionStatus.replace('_', ' ')}</span>}</dd>
            <dt className="text-slate-500">Period</dt><dd>{fmtDate(w.currentPeriodStart)} – {fmtDate(w.currentPeriodEnd)}</dd>
            <dt className="text-slate-500">Licence</dt><dd><LicenceCell w={w} /></dd>
          </dl>
          {isOwner && (
            <div className="flex flex-wrap gap-2">
              {[1, 3, 6, 12].map((m) => (
                <Button key={m} variant="secondary" disabled={action.busy} onClick={() => act(() => erp.updateSubscription(w.id, { extendMonths: m }))}>
                  <CalendarPlus size={15} /> +{m} mo
                </Button>
              ))}
            </div>
          )}
          <p className="text-xs text-slate-500 mt-3">
            Extending adds to the current licence date, or to today if there is none or it has passed. After the date there are 7 grace days, then the workspace becomes read-only.
          </p>
        </Card>

        <Card title="Usage">
          <UsageMeters metrics={usage.metrics} />
          <p className="text-xs text-slate-400 mt-3">Counted {ago(usage.countedAt)}</p>
        </Card>

        <div className="space-y-6">
          {pendingUpgradeRequest && (
            <Card title="Upgrade request">
              <div className="text-sm space-y-2">
                <div className="flex items-center gap-2">
                  <PlanBadge plan={pendingUpgradeRequest.fromPlanId} /> → <PlanBadge plan={pendingUpgradeRequest.toPlanId} />
                  <span className="text-slate-500">{pendingUpgradeRequest.billingInterval === 'year' ? 'annual' : 'monthly'}</span>
                </div>
                {pendingUpgradeRequest.note && <p className="text-slate-600">“{pendingUpgradeRequest.note}”</p>}
                <p className="text-xs text-slate-500">Requested {fmtDateTime(pendingUpgradeRequest.requestedAt)}</p>
              </div>
              {isOwner && (
                <div className="flex gap-2 mt-4">
                  <Button onClick={() => setDialog({ kind: 'decide', request: pendingUpgradeRequest, decision: 'approved' })}>Approve</Button>
                  <Button variant="secondary" onClick={() => setDialog({ kind: 'decide', request: pendingUpgradeRequest, decision: 'rejected' })}>Reject</Button>
                </div>
              )}
            </Card>
          )}
          <HisabixLinkCard
            workspaceId={w.id}
            workspaceName={w.name}
            hisabixIncluded={w.hisabixIncluded}
            sync={data.hisabixSync}
            onSynced={reload}
          />
          <Card title="Contact">
            <dl className="grid grid-cols-[100px_1fr] gap-y-2 text-sm">
              <dt className="text-slate-500">Owner</dt><dd>{w.ownerName ?? '—'}<div className="text-xs text-slate-500">{w.ownerEmail}</div></dd>
              <dt className="text-slate-500">Email</dt><dd>{w.supportEmail ?? '—'}</dd>
              <dt className="text-slate-500">Phone</dt><dd>{w.supportPhone ?? '—'}</dd>
            </dl>
          </Card>
        </div>

        <WorkspaceInvoices workspaceId={w.id} isOwner={isOwner} />

        <Card title={`Members · ${members.length}`} className="xl:col-span-3">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="pb-2 font-medium">Name</th><th className="pb-2 font-medium">Login</th><th className="pb-2 font-medium">Role</th>
                <th className="pb-2 font-medium">Status</th><th className="pb-2 font-medium">Last login</th><th />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((m) => (
                <tr key={m.userId}>
                  <td className="py-2">{m.name}</td>
                  <td className="py-2 text-slate-600">{m.email}</td>
                  <td className="py-2">{m.role.replace('_', ' ')}</td>
                  <td className="py-2 space-x-1">
                    {m.membershipStatus !== 'active' && <Badge tone="orange">{m.membershipStatus}</Badge>}
                    {m.userStatus === 'disabled' ? <Badge tone="red">Account disabled</Badge> : m.membershipStatus === 'active' && <Badge tone="green">Active</Badge>}
                  </td>
                  <td className="py-2 text-slate-600">{ago(m.lastLoginAt)}</td>
                  <td className="py-2 text-right space-x-2 whitespace-nowrap">
                    <Button variant="ghost" onClick={() => setDialog({ kind: 'password', member: m })}>
                      <KeyRound size={15} /> Reset password
                    </Button>
                    {isOwner && (
                      <Button variant="ghost" onClick={() => setDialog({ kind: 'user-status', member: m })}>
                        {m.userStatus === 'active' ? 'Disable' : 'Enable'}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {members.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-500">No members.</td></tr>}
            </tbody>
          </table>
        </Card>

        <ActivityCard workspaceId={w.id} />
        <WorkspaceNotes workspaceId={w.id} />

        <Card title="Recent activity in the workspace" className="xl:col-span-2">
          {recentActivity.length === 0 ? (
            <p className="text-sm text-slate-500">Nothing recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {recentActivity.map((a, i) => (
                <li key={i} className="py-2 flex gap-3">
                  <span className="text-slate-500 whitespace-nowrap">{fmtDateTime(a.at)}</span>
                  <Badge>{a.module}</Badge>
                  <span className="text-slate-700">{a.message}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Operator changes">
          <Link to={`/erp/audit?workspaceId=${encodeURIComponent(w.id)}`} className="text-sm text-brand-dark underline">
            See every operator change to this workspace
          </Link>
        </Card>
      </div>

      {dialog?.kind === 'suspend' && (
        <SuspendDialog busy={action.busy} error={action.error} onClose={() => setDialog(null)} onSuspend={(reason) => act(() => erp.setStatus(w.id, { status: 'suspended', reason }))} />
      )}
      {dialog?.kind === 'subscription' && (
        <SubscriptionDialog w={w} busy={action.busy} error={action.error} onClose={() => setDialog(null)} onSave={(p) => act(() => erp.updateSubscription(w.id, p))} />
      )}
      {dialog?.kind === 'decide' && (
        <DecideDialog
          request={dialog.request}
          decision={dialog.decision}
          busy={action.busy}
          error={action.error}
          onClose={() => setDialog(null)}
          onDecide={(input) => act(() => erp.decideUpgradeRequest(dialog.request.id, input))}
        />
      )}
      {dialog?.kind === 'user-status' && (
        <Modal title={`${dialog.member.userStatus === 'active' ? 'Disable' : 'Enable'} ${dialog.member.name}`} onClose={() => setDialog(null)}>
          <p className="text-sm text-slate-600">
            {dialog.member.userStatus === 'active'
              ? 'The person can no longer sign in — in every workspace they belong to, not only this one. Their sessions end within about 30 seconds.'
              : 'The person can sign in again.'}
          </p>
          <ErrorBox>{action.error}</ErrorBox>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button>
            <Button
              variant={dialog.member.userStatus === 'active' ? 'danger' : 'primary'}
              disabled={action.busy}
              onClick={() => act(() => erp.setUserStatus(dialog.member.userId, dialog.member.userStatus === 'active' ? 'disabled' : 'active'))}
            >
              {dialog.member.userStatus === 'active' ? 'Disable' : 'Enable'}
            </Button>
          </div>
        </Modal>
      )}
      {dialog?.kind === 'password' && (
        <Modal title={`Reset password · ${dialog.member.name}`} onClose={() => setDialog(null)}>
          {dialog.password ? (
            <SecretBox label="New password" value={dialog.password} />
          ) : (
            <>
              <p className="text-sm text-slate-600">
                A new password is generated. The old one stops working and every session of this person ends (in all their workspaces).
              </p>
              <ErrorBox>{action.error}</ErrorBox>
              <Button
                disabled={action.busy}
                onClick={async () => {
                  const r = await action.run(() => erp.resetMemberPassword(w.id, dialog.member.userId));
                  if (r) setDialog({ ...dialog, password: r.temporaryPassword });
                }}
              >
                Generate new password
              </Button>
            </>
          )}
        </Modal>
      )}
    </>
  );
}

function UsageMeters({ metrics }: { metrics: UsageMetricSnapshot[] }) {
  return (
    <ul className="space-y-3">
      {metrics.map((m) => {
        const numeric = typeof m.limit === 'number';
        const pct = numeric ? Math.min(100, (m.used / Math.max(1, m.limit as number)) * 100) : 0;
        const over = numeric && m.used >= (m.limit as number);
        return (
          <li key={m.limitKey}>
            <div className="flex justify-between text-sm">
              <span>{LIMIT_LABELS[m.limitKey] ?? m.limitKey}</span>
              <span className={over ? 'text-red-600 font-medium' : 'text-slate-600'}>
                {m.used} / {numeric ? m.limit : m.limit === 'unlimited' ? '∞' : 'custom'}
              </span>
            </div>
            <div className="h-1.5 rounded bg-slate-100 mt-1 overflow-hidden">
              {numeric && <div className={over ? 'h-full bg-red-500' : pct >= 80 ? 'h-full bg-amber-500' : 'h-full bg-brand'} style={{ width: `${pct}%` }} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function SuspendDialog({ busy, error, onClose, onSuspend }: { busy: boolean; error: string | null; onClose: () => void; onSuspend: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  return (
    <Modal title="Suspend workspace" onClose={onClose}>
      <p className="text-sm text-slate-600">Everyone in the workspace is signed out and cannot sign in until you unsuspend it. Their data is kept.</p>
      <Field label="Reason (shown to the workspace) *" hint="e.g. Payment pending">
        <Textarea rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <ErrorBox>{error}</ErrorBox>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" disabled={busy || !reason.trim()} onClick={() => onSuspend(reason.trim())}>Suspend</Button>
      </div>
    </Modal>
  );
}

function SubscriptionDialog({ w, busy, error, onClose, onSave }: {
  w: OperatorWorkspaceDetail['workspace'];
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (p: UpdateOperatorSubscriptionInput) => void;
}) {
  const [planId, setPlanId] = useState<PlanId>(w.planId);
  const [interval, setInterval] = useState<BillingInterval>(w.billingInterval);
  const [status, setStatus] = useState<SubscriptionStatus>(w.subscriptionStatus);
  const [noExpiry, setNoExpiry] = useState(!w.licenceExpiresAt);
  const [date, setDate] = useState(w.licenceExpiresAt ? toDateInput(w.licenceExpiresAt) : '');
  const [note, setNote] = useState('');

  function save() {
    const p: UpdateOperatorSubscriptionInput = {};
    if (planId !== w.planId) p.planId = planId;
    if (interval !== w.billingInterval) p.billingInterval = interval;
    if (status !== w.subscriptionStatus) p.status = status;
    const newExpiry = noExpiry ? null : date ? endOfDayPk(date) : undefined;
    const oldDate = w.licenceExpiresAt ? toDateInput(w.licenceExpiresAt) : null;
    if (newExpiry === null && w.licenceExpiresAt) p.licenceExpiresAt = null;
    if (newExpiry && date !== oldDate) p.licenceExpiresAt = newExpiry;
    if (note.trim()) p.note = note.trim();
    onSave(p);
  }

  return (
    <Modal title="Edit plan & licence" onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Plan">
          <Select value={planId} onChange={(e) => setPlanId(e.target.value as PlanId)}>
            {PLAN_IDS.map((p) => <option key={p} value={p}>{PLAN_LABELS[p]}</option>)}
          </Select>
        </Field>
        <Field label="Billing">
          <Select value={interval} onChange={(e) => setInterval(e.target.value as BillingInterval)}>
            <option value="month">Monthly</option>
            <option value="year">Annual</option>
          </Select>
        </Field>
      </div>
      <Field label="Subscription status" hint="Cancelled or expired makes the workspace read-only, whatever the licence date.">
        <Select value={status} onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}>
          {SUBSCRIPTION_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </Select>
      </Field>
      <Field label="Licence valid until">
        <Input type="date" value={date} disabled={noExpiry} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={noExpiry} onChange={(e) => setNoExpiry(e.target.checked)} />
        No licence date (never expires)
      </label>
      <Field label="Note (audit log)" hint="e.g. Paid annual, invoice #45">
        <Input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <ErrorBox>{error}</ErrorBox>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button disabled={busy || (!noExpiry && !date)} onClick={save}>Save</Button>
      </div>
    </Modal>
  );
}

/** The workspace's last invoices, with what it still owes. */
function WorkspaceInvoices({ workspaceId, isOwner }: { workspaceId: string; isOwner: boolean }) {
  const { data, error } = useAsync(() => erp.listInvoices({ workspaceId, limit: 5 }), [workspaceId]);
  return (
    <Card
      title={data ? `Invoices · ${data.meta.total}${data.outstandingMinor > 0 ? ` · ${money(data.outstandingMinor)} due` : ''}` : 'Invoices'}
      className="xl:col-span-3"
      actions={
        <>
          {data && data.meta.total > 5 && (
            <Link to="/erp/billing"><Button variant="ghost">All invoices</Button></Link>
          )}
          {isOwner && (
            <Link to={`/erp/billing/new?workspaceId=${encodeURIComponent(workspaceId)}`}>
              <Button variant="secondary">New invoice</Button>
            </Link>
          )}
        </>
      }
    >
      <ErrorBox>{error}</ErrorBox>
      {data ? <InvoiceTable items={data.items} showWorkspace={false} /> : <Loading />}
    </Card>
  );
}

/** How much the customer uses the product: orders and till sales in 30 days. */
function ActivityCard({ workspaceId }: { workspaceId: string }) {
  const { data, error } = useAsync(() => erp.workspaceActivity(workspaceId), [workspaceId]);
  return (
    <Card title="Usage of the product (30 days)" className="xl:col-span-3">
      <ErrorBox>{error}</ErrorBox>
      {!data ? (
        !error && <Loading />
      ) : (
        <div className="grid lg:grid-cols-3 gap-4 items-start">
          <dl className="grid grid-cols-2 lg:grid-cols-1 gap-3 text-sm">
            <div><dt className="text-slate-500">Orders</dt><dd className="text-xl font-semibold">{data.orders30Days.toLocaleString('en-PK')}</dd></div>
            <div><dt className="text-slate-500">POS sales</dt><dd className="text-xl font-semibold">{data.posSales30Days.toLocaleString('en-PK')}</dd></div>
            <div><dt className="text-slate-500">Last order</dt><dd className="font-medium">{data.lastOrderAt ? `${fmtDate(data.lastOrderAt)} (${ago(data.lastOrderAt)})` : 'No order yet'}</dd></div>
          </dl>
          <div className="lg:col-span-2">
            <DailyBars title="Orders per day" unit="orders" days={data.trend.map((t) => ({ date: t.date, value: t.orders }))} />
          </div>
        </div>
      )}
    </Card>
  );
}

function WorkspaceNotes({ workspaceId }: { workspaceId: string }) {
  const { operator, isOwner } = useErpOperator();
  const notes = useAsync(() => erp.listNotes(workspaceId), [workspaceId]);
  const tags = useAsync(() => erp.getTags(workspaceId), [workspaceId]);
  return (
    <>
      <ErrorBox>{notes.error ?? tags.error}</ErrorBox>
      <NotesCard
        className="xl:col-span-3"
        notes={(notes.data ?? []).map((n) => ({
          id: n.id, text: n.text, author: n.operatorEmail, at: n.createdAt,
          canDelete: isOwner || n.operatorId === operator?.id,
        }))}
        tags={tags.data ?? []}
        onAdd={async (text) => { await erp.addNote(workspaceId, text); await notes.reload(); }}
        onDelete={async (id) => { await erp.deleteNote(id); await notes.reload(); }}
        onSetTags={async (t) => { await erp.setTags(workspaceId, t); await tags.reload(); }}
      />
    </>
  );
}
