import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, ErrorBox, Field, Input, Loading, Modal, Select, type Tone } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { fmtDateTime } from '@/lib/format';
import { endOfDayPk, erp } from './api';
import { Pager, PlanBadge, useAction, useErpOperator } from './common';
import { PLAN_LABELS, type DecideUpgradeRequestInput, type OperatorUpgradeRequest, type UpgradeRequest, type UpgradeRequestStatus } from './types';

const STATUS_TONE: Record<UpgradeRequestStatus, Tone> = { pending: 'orange', approved: 'green', rejected: 'red', withdrawn: 'slate' };

export function UpgradeRequestsPage() {
  const { isOwner } = useErpOperator();
  const [status, setStatus] = useState<'' | UpgradeRequestStatus>('pending');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useAsync(
    () => erp.listUpgradeRequests({ status: status || undefined, page, limit: 25 }),
    [status, page],
  );
  const [deciding, setDeciding] = useState<{ request: OperatorUpgradeRequest; decision: 'approved' | 'rejected' } | null>(null);
  const action = useAction(reload);

  return (
    <>
      <PageHeader
        title="Upgrade requests"
        subtitle="Workspaces asking for a different plan. Approving changes the plan straight away."
        actions={<Button variant="secondary" onClick={reload} disabled={loading}><RefreshCw size={16} /> Refresh</Button>}
      />
      <div className="flex gap-3 mb-4">
        <Select className="max-w-48" value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setPage(1); }}>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="withdrawn">Withdrawn</option>
          <option value="">All</option>
        </Select>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {loading && !data ? (
        <Loading />
      ) : (
        <>
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-left">
                <tr>
                  {['Requested', 'Workspace', 'Change', 'Note', 'Status', ''].map((h) => <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.items ?? []).map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{fmtDateTime(r.requestedAt)}</td>
                    <td className="px-4 py-3">
                      <Link to={`/erp/workspaces/${r.workspaceId}`} className="font-medium hover:underline">{r.workspaceName ?? r.workspaceId}</Link>
                      {r.workspaceSlug && <div className="text-xs text-slate-500">{r.workspaceSlug}</div>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <PlanBadge plan={r.fromPlanId} /> → <PlanBadge plan={r.toPlanId} />
                      <div className="text-xs text-slate-500 mt-1">{r.billingInterval === 'year' ? 'annual' : 'monthly'}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-xs">
                      {r.note ?? '—'}
                      {r.decisionNote && <div className="text-xs text-slate-500 mt-1">Decision: {r.decisionNote}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge>
                      {r.decidedAt && <div className="text-xs text-slate-500 mt-1">{fmtDateTime(r.decidedAt)}</div>}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      {isOwner && r.status === 'pending' && (
                        <>
                          <Button onClick={() => setDeciding({ request: r, decision: 'approved' })}>Approve</Button>
                          <Button variant="secondary" onClick={() => setDeciding({ request: r, decision: 'rejected' })}>Reject</Button>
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
      {deciding && (
        <DecideDialog
          request={deciding.request}
          decision={deciding.decision}
          busy={action.busy}
          error={action.error}
          onClose={() => setDeciding(null)}
          onDecide={async (input) => {
            const r = await action.run(() => erp.decideUpgradeRequest(deciding.request.id, input));
            if (r) setDeciding(null);
          }}
        />
      )}
    </>
  );
}

export function DecideDialog({ request, decision, busy, error, onClose, onDecide }: {
  request: UpgradeRequest;
  decision: 'approved' | 'rejected';
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onDecide: (input: DecideUpgradeRequestInput) => void;
}) {
  const [note, setNote] = useState('');
  const [date, setDate] = useState('');
  const approve = decision === 'approved';
  return (
    <Modal title={`${approve ? 'Approve' : 'Reject'} upgrade to ${PLAN_LABELS[request.toPlanId]}`} onClose={onClose}>
      <p className="text-sm text-slate-600">
        {approve
          ? `The workspace moves from ${PLAN_LABELS[request.fromPlanId]} to ${PLAN_LABELS[request.toPlanId]} (${request.billingInterval === 'year' ? 'annual' : 'monthly'}) now.`
          : 'The plan stays as it is. The workspace sees the request as rejected, with your note.'}
      </p>
      <Field label="Note (shown to the workspace)">
        <Input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder={approve ? 'e.g. Paid by bank transfer' : 'e.g. Please clear the pending invoice first'} />
      </Field>
      {approve && (
        <Field label="Licence valid until (optional)" hint="Leave empty to keep the current licence date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      )}
      <ErrorBox>{error}</ErrorBox>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button
          variant={approve ? 'primary' : 'danger'}
          disabled={busy}
          onClick={() =>
            onDecide({
              decision,
              note: note.trim() || undefined,
              licenceExpiresAt: approve && date ? endOfDayPk(date) : undefined,
            })
          }
        >
          {approve ? 'Approve' : 'Reject'}
        </Button>
      </div>
    </Modal>
  );
}
