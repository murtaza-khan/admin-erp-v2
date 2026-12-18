import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/Layout';
import { Badge, Card, ErrorBox, Loading, Stat } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { useAsync } from '@/lib/useAsync';
import { daysLeft, fmtDate } from '@/lib/format';
import { hisabix, licenceState } from '@/products/hisabix/api';
import { erp } from '@/products/erp/api';

export function OverviewPage() {
  const { hisabixOperator, erp: erpSession } = useAuth();
  return (
    <>
      <PageHeader title="Overview" subtitle="All products at a glance" />
      {hisabixOperator ? <HisabixOverview /> : <NotConnected product="Hisabix" to="/hisabix/shops" />}
      <div className="h-8" />
      {erpSession ? <ErpSummary /> : <NotConnected product="ERP-Ecom" to="/erp" />}
    </>
  );
}

function NotConnected({ product, to }: { product: string; to: string }) {
  return (
    <Card title={product}>
      <p className="text-sm text-slate-500">
        Not signed in to {product}. <Link to={to} className="text-brand-dark underline">Connect</Link>
      </p>
    </Card>
  );
}

function HisabixOverview() {
  const { data: shops, error, loading } = useAsync(() => hisabix.listShops(), []);
  if (loading && !shops) return <Loading />;
  if (error) return <ErrorBox>Hisabix: {error}</ErrorBox>;
  const all = shops ?? [];
  const blocked = all.filter((s) => s.status === 'blocked');
  const expiring = all
    .filter((s) => s.status === 'active' && daysLeft(s.licence_expires_at) <= 7)
    .sort((a, b) => a.licence_expires_at.localeCompare(b.licence_expires_at));
  const voiceToday = all.reduce((n, s) => n + s.voice_today, 0);
  const voice30 = all.reduce((n, s) => n + s.voice_30d, 0);

  return (
    <>
      <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Hisabix</h2>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <Stat label="Shops" value={all.length} />
        <Stat label="Expiring / expired" value={expiring.length} tone={expiring.length ? 'orange' : undefined} />
        <Stat label="Blocked" value={blocked.length} tone={blocked.length ? 'red' : undefined} />
        <Stat label="Voice bills today" value={voiceToday} />
        <Stat label="Voice bills (30 days)" value={voice30} />
      </div>
      <Card title="Needs renewal (7 days or less)">
        {expiring.length === 0 ? (
          <p className="text-sm text-slate-500">Nothing expiring this week.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {expiring.map((s) => {
              const st = licenceState(s);
              return (
                <li key={s.id} className="py-2 flex items-center justify-between gap-3">
                  <Link to={`/hisabix/shops/${s.id}`} className="font-medium hover:underline">
                    {s.name} <span className="text-slate-400 font-normal">{s.code}</span>
                  </Link>
                  <span className="flex items-center gap-2 text-sm text-slate-500">
                    {fmtDate(s.licence_expires_at)} <Badge tone={st.tone}>{st.label}</Badge>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

function ErpSummary() {
  const { data, error, loading } = useAsync(() => erp.overview(), []);
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox>ERP: {error}</ErrorBox>;
  const attention = data.licences.expiring + data.licences.grace + data.licences.expired;
  return (
    <>
      <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">
        ERP-Ecom <Link to="/erp" className="normal-case tracking-normal font-normal text-brand-dark underline ml-2">details</Link>
      </h2>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Stat label="Workspaces" value={data.workspaces.total} />
        <Stat label="Suspended" value={data.workspaces.suspended} tone={data.workspaces.suspended ? 'red' : undefined} />
        <Stat label="Licences needing attention" value={attention} tone={attention ? 'orange' : undefined} />
        <Stat label="Pending upgrade requests" value={data.pendingUpgradeRequests} tone={data.pendingUpgradeRequests ? 'orange' : undefined} />
        <Stat label="With Hisabix" value={data.hisabixWorkspaces} />
      </div>
    </>
  );
}
