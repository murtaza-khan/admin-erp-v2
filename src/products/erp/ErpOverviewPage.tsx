import { Link } from 'react-router-dom';
import { ArrowUpCircle, Plus, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Button, Card, ErrorBox, Loading, Stat } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { erp } from './api';
import { PlanBadge, useErpOperator } from './common';
import { PLAN_IDS } from './types';

export function ErpOverviewPage() {
  const { isOwner } = useErpOperator();
  const { data, error, loading, reload } = useAsync(() => erp.overview(), []);
  return (
    <>
      <PageHeader
        title="ERP-Ecom"
        subtitle="Workspaces, plans and licences"
        actions={
          <>
            <Button variant="secondary" onClick={reload} disabled={loading}><RefreshCw size={16} /> Refresh</Button>
            {isOwner && <Link to="/erp/workspaces/new"><Button><Plus size={16} /> New workspace</Button></Link>}
          </>
        }
      />
      <ErrorBox>{error}</ErrorBox>
      {loading && !data ? (
        <Loading />
      ) : data ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <Stat label="Workspaces" value={data.workspaces.total} />
            <Stat label="Active" value={data.workspaces.active} />
            <Stat label="Suspended" value={data.workspaces.suspended} tone={data.workspaces.suspended ? 'red' : undefined} />
            <Stat label="New (30 days)" value={data.workspaces.createdLast30Days} />
          </div>
          <div className="grid lg:grid-cols-3 gap-6">
            <Card title="By plan">
              <ul className="space-y-2">
                {PLAN_IDS.map((p) => (
                  <li key={p} className="flex items-center justify-between text-sm">
                    <PlanBadge plan={p} />
                    <span className="font-semibold">{data.byPlan[p] ?? 0}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-slate-500 mt-3">{data.hisabixWorkspaces} workspace(s) on a plan that includes Hisabix.</p>
            </Card>
            <Card title="Licences">
              <ul className="space-y-2 text-sm">
                <li className="flex justify-between"><span>Expiring (≤ 14 days)</span><b className={data.licences.expiring ? 'text-amber-600' : ''}>{data.licences.expiring}</b></li>
                <li className="flex justify-between"><span>In grace (7 days after expiry)</span><b className={data.licences.grace ? 'text-amber-600' : ''}>{data.licences.grace}</b></li>
                <li className="flex justify-between"><span>Expired (read-only)</span><b className={data.licences.expired ? 'text-red-600' : ''}>{data.licences.expired}</b></li>
              </ul>
              <p className="text-xs text-slate-500 mt-3">Workspaces without a licence date are never expired.</p>
            </Card>
            <Card title="Upgrade requests">
              <div className="text-3xl font-bold">{data.pendingUpgradeRequests}</div>
              <p className="text-sm text-slate-500 mb-3">waiting for a decision</p>
              <Link to="/erp/upgrade-requests"><Button variant="secondary"><ArrowUpCircle size={16} /> Review requests</Button></Link>
            </Card>
          </div>
        </>
      ) : null}
    </>
  );
}
