import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/Layout';
import { Badge, Card, ErrorBox, Loading, Stat } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { daysLeft, fmtDate } from '@/lib/format';
import { hisabix, licenceState } from '@/products/hisabix/api';

export function OverviewPage() {
  const { data: shops, error, loading } = useAsync(() => hisabix.listShops(), []);
  if (loading && !shops) return <Loading />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  const all = shops ?? [];
  const blocked = all.filter((s) => s.status === 'blocked');
  const expiring = all
    .filter((s) => s.status === 'active' && daysLeft(s.licence_expires_at) <= 7)
    .sort((a, b) => a.licence_expires_at.localeCompare(b.licence_expires_at));
  const voiceToday = all.reduce((n, s) => n + s.voice_today, 0);
  const voice30 = all.reduce((n, s) => n + s.voice_30d, 0);

  return (
    <>
      <PageHeader title="Overview" subtitle="All products at a glance" />
      <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">Hisabix</h2>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <Stat label="Shops" value={all.length} />
        <Stat label="Expiring / expired" value={expiring.length} tone={expiring.length ? 'orange' : undefined} />
        <Stat label="Blocked" value={blocked.length} tone={blocked.length ? 'red' : undefined} />
        <Stat label="Voice bills today" value={voiceToday} />
        <Stat label="Voice bills (30 days)" value={voice30} />
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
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
        <Card title="ERP-Ecom">
          <p className="text-sm text-slate-500">
            Not connected yet. The ERP backend needs its operator API before workspaces and subscriptions show here.{' '}
            <Link to="/erp" className="text-brand-dark underline">Details</Link>
          </p>
        </Card>
      </div>
    </>
  );
}
