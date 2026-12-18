import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { Badge, Button } from '@/components/ui';
import { fmtDate } from '@/lib/format';
import { licenceBadge } from './api';
import { PLAN_LABELS, type OperatorWorkspaceRow, type PlanId } from './types';

export function useErpOperator() {
  const { erp } = useAuth();
  return { operator: erp?.operator ?? null, isOwner: erp?.operator.role === 'owner' };
}

export const PlanBadge = ({ plan }: { plan: PlanId }) => (
  <Badge tone={plan === 'enterprise' ? 'blue' : plan === 'starter' ? 'slate' : 'green'}>{PLAN_LABELS[plan] ?? plan}</Badge>
);

export const StatusBadge = ({ status }: { status: 'active' | 'suspended' }) =>
  status === 'suspended' ? <Badge tone="red">Suspended</Badge> : <Badge tone="green">Active</Badge>;

export function LicenceCell({ w }: { w: Pick<OperatorWorkspaceRow, 'licenceState' | 'licenceExpiresAt'> }) {
  const b = licenceBadge(w);
  return (
    <>
      <Badge tone={b.tone}>{b.label}</Badge>
      {w.licenceExpiresAt && <div className="text-xs text-slate-500 mt-1">until {fmtDate(w.licenceExpiresAt)}</div>}
    </>
  );
}

export function Pager({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return <div className="text-xs text-slate-500 mt-3">{total} total</div>;
  return (
    <div className="flex items-center justify-between mt-3 text-sm text-slate-600">
      <span>{total} total · page {page} of {totalPages}</span>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft size={15} /> Prev</Button>
        <Button variant="secondary" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next <ChevronRight size={15} /></Button>
      </div>
    </div>
  );
}

/** Run a change with busy/error state, then call `after` (usually reload). */
export function useAction(after?: () => Promise<unknown> | void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    setBusy(true);
    setError(null);
    try {
      const r = await fn();
      await after?.();
      return r;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}
