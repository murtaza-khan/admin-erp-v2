import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, ErrorBox, Field, Input, Loading, Modal, Select, Textarea, type Tone } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { fmtDateTime } from '@/lib/format';
import { endOfDayPk, erp } from './api';
import { Pager, PlanBadge, useAction, useErpOperator } from './common';
import {
  BUSINESS_TYPE_LABELS,
  CATEGORY_LABELS,
  CHANNEL_LABELS,
  PLAN_IDS,
  PLAN_LABELS,
  type ApproveSignupRequestResult,
  type BillingInterval,
  type PlanId,
  type SignupRequest,
  type SignupRequestStatus,
} from './types';

const STATUS_TONE: Record<SignupRequestStatus, Tone> = { pending: 'orange', approved: 'green', rejected: 'red' };

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);

/** WhatsApp chat link for a number like +923001234567. */
const waLink = (n: string) => `https://wa.me/${n.replace(/[^\d]/g, '')}`;

/** YYYY-MM-DD, `days` from today. */
function daysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Businesses that asked for access from the ERP website's "Request access"
 * form. Approving creates the workspace (same as New workspace) and emails the
 * owner a one-use link to choose a password; rejecting emails the reason.
 */
export function SignupRequestsPage() {
  const { isOwner } = useErpOperator();
  const [status, setStatus] = useState<'' | SignupRequestStatus>('pending');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useAsync(
    () => erp.listSignupRequests({ status: status || undefined, page, limit: 25 }),
    [status, page],
  );
  const [approving, setApproving] = useState<SignupRequest | null>(null);
  const [rejecting, setRejecting] = useState<SignupRequest | null>(null);
  const [done, setDone] = useState<ApproveSignupRequestResult | null>(null);
  const action = useAction(reload);

  return (
    <>
      <PageHeader
        title="Signup requests"
        subtitle="Businesses asking for an account. Approve to create their workspace and email them a password link."
        actions={<Button variant="secondary" onClick={reload} disabled={loading}><RefreshCw size={16} /> Refresh</Button>}
      />
      <div className="flex items-center gap-3 mb-4">
        <Select className="max-w-48" value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setPage(1); }}>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="">All</option>
        </Select>
        {data && <span className="text-sm text-slate-500">{data.pendingCount} waiting</span>}
      </div>
      {done && (
        <div className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          Workspace <Link className="font-medium underline" to={`/erp/workspaces/${done.workspace.id}`}>{done.workspace.name}</Link> created for {done.request.email}.{' '}
          {done.welcomeSent
            ? done.ownerCreated
              ? 'A link to set their password was emailed.'
              : 'They already had an account; they were emailed to sign in.'
            : 'The welcome email could not be sent: share the login details with them yourself, or reset their password from the workspace page.'}
        </div>
      )}
      <ErrorBox>{error}</ErrorBox>
      {loading && !data ? (
        <Loading />
      ) : (
        <>
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-left">
                <tr>
                  {['Received', 'Business', 'Contact', 'Details', 'Status', ''].map((h) => <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.items ?? []).map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{r.businessName}</div>
                      <div className="text-xs text-slate-500">
                        {BUSINESS_TYPE_LABELS[r.businessType] ?? r.businessType}
                        {r.category ? ` · ${CATEGORY_LABELS[r.category] ?? r.category}` : ''}
                      </div>
                      <div className="text-xs text-slate-500">{r.city}, {r.country}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{r.fullName}</div>
                      <a className="text-xs text-blue-700 hover:underline" href={`mailto:${r.email}`}>{r.email}</a>
                      <div>
                        <a className="text-xs text-green-700 hover:underline" href={waLink(r.whatsapp)} target="_blank" rel="noreferrer">WhatsApp {r.whatsapp}</a>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs">
                      {r.branches && <div className="text-xs">Branches: {r.branches}</div>}
                      {r.salesChannels.length > 0 && (
                        <div className="text-xs">Sells on: {r.salesChannels.map((c) => CHANNEL_LABELS[c] ?? c).join(', ')}</div>
                      )}
                      {r.planId && <div className="mt-1"><PlanBadge plan={r.planId} /></div>}
                      {r.message && <div className="mt-1 text-xs italic">“{r.message}”</div>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge>
                      {r.decidedAt && <div className="text-xs text-slate-500 mt-1">{fmtDateTime(r.decidedAt)}{r.decidedByEmail ? ` by ${r.decidedByEmail}` : ''}</div>}
                      {r.rejectReason && <div className="text-xs text-slate-500 mt-1">Reason: {r.rejectReason}</div>}
                      {r.workspaceId && <Link className="text-xs text-blue-700 hover:underline" to={`/erp/workspaces/${r.workspaceId}`}>Open workspace</Link>}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      {isOwner && r.status === 'pending' && (
                        <>
                          <Button onClick={() => { setDone(null); setApproving(r); }}>Approve</Button>
                          <Button variant="secondary" onClick={() => setRejecting(r)}>Reject</Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {data && data.items.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No requests.</td></tr>}
              </tbody>
            </table>
          </div>
          {data && <Pager page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} onPage={setPage} />}
        </>
      )}
      {approving && (
        <ApproveDialog
          request={approving}
          busy={action.busy}
          error={action.error}
          onClose={() => setApproving(null)}
          onApprove={async (input) => {
            const r = await action.run(() => erp.approveSignupRequest(approving.id, input));
            if (r) { setApproving(null); setDone(r); }
          }}
        />
      )}
      {rejecting && (
        <RejectDialog
          request={rejecting}
          busy={action.busy}
          error={action.error}
          onClose={() => setRejecting(null)}
          onReject={async (reason) => {
            const r = await action.run(() => erp.rejectSignupRequest(rejecting.id, reason));
            if (r) setRejecting(null);
          }}
        />
      )}
    </>
  );
}

const LICENCE_OPTIONS = [
  { days: 0, label: 'No end date' },
  { days: 14, label: '14-day trial' },
  { days: 30, label: '1 month' },
  { days: 90, label: '3 months' },
  { days: 180, label: '6 months' },
  { days: 365, label: '1 year' },
];

function ApproveDialog({ request, busy, error, onClose, onApprove }: {
  request: SignupRequest;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onApprove: (input: { workspaceName: string; workspaceSlug: string; planId: PlanId; billingInterval: BillingInterval; licenceExpiresAt?: string }) => void;
}) {
  const [name, setName] = useState(request.businessName);
  const [slug, setSlug] = useState(slugify(request.businessName));
  const [slugTouched, setSlugTouched] = useState(false);
  const [planId, setPlanId] = useState<PlanId>(request.planId ?? 'starter');
  const [interval, setInterval] = useState<BillingInterval>('month');
  const [licenceDays, setLicenceDays] = useState(14);
  const slugOk = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 3;
  return (
    <Modal title={`Approve ${request.businessName}`} onClose={onClose}>
      <p className="text-sm text-slate-600">
        A workspace is created with {request.fullName} ({request.email}) as owner, and they are emailed a link to choose their password.
      </p>
      <Field label="Workspace name">
        <Input value={name} maxLength={120} onChange={(e) => { setName(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)); }} />
      </Field>
      <Field label="Workspace ID (slug)" hint="Lowercase letters, numbers and hyphens. Used to sign in; cannot be changed later.">
        <Input value={slug} maxLength={48} onChange={(e) => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} />
      </Field>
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
      <Field label="Licence" hint={licenceDays ? `Until ${daysFromToday(licenceDays)}` : 'No date enforced'}>
        <Select value={String(licenceDays)} onChange={(e) => setLicenceDays(Number(e.target.value))}>
          {LICENCE_OPTIONS.map((o) => <option key={o.days} value={o.days}>{o.label}</option>)}
        </Select>
      </Field>
      <ErrorBox>{error}</ErrorBox>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button
          disabled={busy || !name.trim() || !slugOk}
          onClick={() =>
            onApprove({
              workspaceName: name.trim(),
              workspaceSlug: slug,
              planId,
              billingInterval: interval,
              licenceExpiresAt: licenceDays ? endOfDayPk(daysFromToday(licenceDays)) : undefined,
            })
          }
        >
          Approve & create workspace
        </Button>
      </div>
    </Modal>
  );
}

function RejectDialog({ request, busy, error, onClose, onReject }: {
  request: SignupRequest;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onReject: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <Modal title={`Reject ${request.businessName}`} onClose={onClose}>
      <p className="text-sm text-slate-600">{request.email} is emailed that their request was not approved, with this reason.</p>
      <Field label="Reason (sent to them)">
        <Textarea value={reason} maxLength={500} rows={3} onChange={(e) => setReason(e.target.value)} placeholder="e.g. We do not serve your city yet" />
      </Field>
      <ErrorBox>{error}</ErrorBox>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" disabled={busy || reason.trim().length < 3} onClick={() => onReject(reason.trim())}>Reject</Button>
      </div>
    </Modal>
  );
}
