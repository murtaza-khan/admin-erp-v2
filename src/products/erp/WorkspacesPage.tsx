import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, ErrorBox, Input, Loading, Select } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { fmtDate } from '@/lib/format';
import { erp } from './api';
import { LicenceCell, Pager, PlanBadge, StatusBadge, useErpOperator } from './common';
import { PLAN_IDS, PLAN_LABELS, type PlanId } from './types';

export function WorkspacesPage() {
  const { isOwner } = useErpOperator();
  const nav = useNavigate();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState<'' | 'active' | 'suspended'>('');
  const [planId, setPlanId] = useState<'' | PlanId>('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [debounced, status, planId]);

  const { data, error, loading, reload } = useAsync(
    () => erp.listWorkspaces({ search: debounced || undefined, status: status || undefined, planId: planId || undefined, page, limit: 25 }),
    [debounced, status, planId, page],
  );

  return (
    <>
      <PageHeader
        title="ERP workspaces"
        subtitle="Every customer workspace, its plan and licence"
        actions={
          <>
            <Button variant="secondary" onClick={reload} disabled={loading}><RefreshCw size={16} /> Refresh</Button>
            {isOwner && <Button onClick={() => nav('/erp/workspaces/new')}><Plus size={16} /> New workspace</Button>}
          </>
        }
      />
      <div className="flex flex-wrap gap-3 mb-4">
        <Input className="max-w-sm" placeholder="Search name, slug, owner…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select className="max-w-44" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </Select>
        <Select className="max-w-44" value={planId} onChange={(e) => setPlanId(e.target.value as typeof planId)}>
          <option value="">All plans</option>
          {PLAN_IDS.map((p) => <option key={p} value={p}>{PLAN_LABELS[p]}</option>)}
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
                  {['Workspace', 'Owner', 'Plan', 'Licence', 'Status', 'Members', 'Created'].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.items ?? []).map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => nav(`/erp/workspaces/${w.id}`)}>
                    <td className="px-4 py-3">
                      <Link to={`/erp/workspaces/${w.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>{w.name}</Link>
                      <div className="text-xs text-slate-500">{w.slug}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{w.ownerName ?? '—'}</div>
                      <div className="text-xs text-slate-500">{w.ownerEmail}</div>
                    </td>
                    <td className="px-4 py-3">
                      <PlanBadge plan={w.planId} />
                      <div className="text-xs text-slate-500 mt-1">
                        {w.billingInterval === 'year' ? 'annual' : 'monthly'}
                        {w.subscriptionStatus !== 'active' && <> · <span className="text-red-600">{w.subscriptionStatus}</span></>}
                        {w.hisabixIncluded && <> · <Badge tone="blue">Hisabix</Badge></>}
                      </div>
                    </td>
                    <td className="px-4 py-3"><LicenceCell w={w} /></td>
                    <td className="px-4 py-3"><StatusBadge status={w.status} /></td>
                    <td className="px-4 py-3">{w.activeMembers}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{fmtDate(w.createdAt)}</td>
                  </tr>
                ))}
                {data && data.items.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">No workspaces match.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {data && <Pager page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} onPage={setPage} />}
        </>
      )}
    </>
  );
}
