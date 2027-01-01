import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { DailyBars } from '@/components/DailyBars';
import { Badge, Button, Card, ErrorBox, Loading, Stat, type Tone } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { useAsync } from '@/lib/useAsync';
import { fmtDate, fmtDateTime } from '@/lib/format';
import { hisabix, type HisabixDashboard, type SyncIssue } from '@/products/hisabix/api';
import { erp } from '@/products/erp/api';
import type { AttentionKind, OperatorDashboard } from '@/products/erp/types';

const num = (n: number) => n.toLocaleString('en-PK');
const rupees = (n: number) => `Rs ${Math.round(n).toLocaleString('en-PK')}`;
const minor = (n: number, currency = 'PKR') => `${currency === 'PKR' ? 'Rs' : currency} ${Math.round(n / 100).toLocaleString('en-PK')}`;

/** One list for both products: what needs an operator today. */
interface Attention {
  key: string;
  product: 'ERP' | 'Hisabix';
  tone: Tone;
  label: string;
  name: string;
  to?: string;
  message: string;
  at?: string | null;
}

const ERP_KIND: Record<AttentionKind, { tone: Tone; label: string; rank: number }> = {
  licence_expired: { tone: 'red', label: 'Licence expired', rank: 0 },
  invoice_overdue: { tone: 'red', label: 'Overdue invoice', rank: 1 },
  hisabix_sync_failed: { tone: 'red', label: 'Sync failing', rank: 2 },
  licence_grace: { tone: 'orange', label: 'In grace', rank: 3 },
  upgrade_request: { tone: 'blue', label: 'Upgrade request', rank: 4 },
  licence_expiring: { tone: 'orange', label: 'Licence ending', rank: 5 },
  inactive_workspace: { tone: 'slate', label: 'Gone quiet', rank: 7 },
};

function attentionItems(e: OperatorDashboard | null, h: HisabixDashboard | null, sync: SyncIssue[] = []): Attention[] {
  const out: (Attention & { rank: number })[] = [];
  for (const [i, a] of (e?.attention ?? []).entries()) {
    const k = ERP_KIND[a.kind];
    out.push({
      key: `e${i}`, product: 'ERP', tone: k.tone, label: k.label, rank: k.rank,
      name: a.workspaceName ?? '—',
      ...(a.workspaceId ? { to: a.kind === 'upgrade_request' ? '/erp/upgrade-requests' : `/erp/workspaces/${a.workspaceId}` } : {}),
      message: a.message, at: a.at ?? null,
    });
  }
  const now = Date.now();
  for (const s of h?.expiring ?? []) {
    const expired = new Date(s.licence_expires_at).getTime() < now;
    out.push({
      key: `hx${s.id}`, product: 'Hisabix', tone: expired ? 'red' : 'orange', label: expired ? 'Licence expired' : 'Licence ending',
      rank: expired ? 0 : 5, name: `${s.name} (${s.code})`, to: `/hisabix/shops/${s.id}`,
      message: expired ? 'Licence date has passed' : 'Licence ends within 7 days', at: s.licence_expires_at,
    });
  }
  for (const s of h?.blocked_shops ?? []) {
    out.push({
      key: `hb${s.id}`, product: 'Hisabix', tone: 'red', label: 'Blocked', rank: 6, name: `${s.name} (${s.code})`,
      to: `/hisabix/shops/${s.id}`, message: s.blocked_reason ?? 'Blocked by an admin',
    });
  }
  for (const s of h?.quiet ?? []) {
    out.push({
      key: `hq${s.id}`, product: 'Hisabix', tone: 'slate', label: 'Gone quiet', rank: 7, name: `${s.name} (${s.code})`,
      to: `/hisabix/shops/${s.id}`, message: s.last_bill_at ? 'No bill in 7 days' : 'No bill saved yet', at: s.last_bill_at,
    });
  }
  // Device problems seen from the server (bills missing, offline, app too old).
  for (const [i, x] of sync.entries()) {
    const who = `${x.name} (${x.code}) · ${x.device}`;
    const to = `/hisabix/shops/${x.shop_id}`;
    if (x.kind === 'missing_bills') {
      out.push({ key: `hs${i}`, product: 'Hisabix', tone: 'red', label: 'Bills missing', rank: 1, name: who, to,
        message: `${x.count} bill number(s) from this device have not reached the server`, at: x.at });
    } else if (x.kind === 'offline') {
      out.push({ key: `hs${i}`, product: 'Hisabix', tone: 'orange', label: 'Device offline', rank: 5, name: who, to,
        message: `${x.device_name ?? 'Device'} not online for 3+ days: its bills may not be on the server`, at: x.at });
    } else {
      out.push({ key: `hs${i}`, product: 'Hisabix', tone: 'orange', label: 'Update needed', rank: 5, name: who, to,
        message: `App v${x.app_version ?? '?'} is below the shop's minimum build`, at: x.at });
    }
  }
  return out.sort((a, b) => a.rank - b.rank);
}

export function OverviewPage() {
  const { hisabixOperator, erp: erpSession } = useAuth();
  const e = useAsync(() => (erpSession ? erp.dashboard() : Promise.resolve(null)), [erpSession]);
  const h = useAsync(() => (hisabixOperator ? hisabix.dashboard() : Promise.resolve(null)), [hisabixOperator]);
  const sync = useAsync(() => (hisabixOperator ? hisabix.syncOverview() : Promise.resolve([] as SyncIssue[])), [hisabixOperator]);
  const loading = e.loading || h.loading;
  const reload = () => { e.reload(); h.reload(); sync.reload(); };
  const items = attentionItems(e.data ?? null, h.data ?? null, sync.data ?? []);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="ERP-Ecom and Hisabix at a glance"
        actions={<Button variant="secondary" onClick={reload} disabled={loading}><RefreshCw size={16} /> Refresh</Button>}
      />

      <Card title={`Needs attention${items.length ? ` (${items.length})` : ''}`} className="mb-8">
        {loading && !e.data && !h.data ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-slate-500">Nothing needs you right now.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((a) => (
              <li key={a.key} className="py-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <Badge tone={a.tone}>{a.label}</Badge>
                <span className="text-xs text-slate-400 w-14">{a.product}</span>
                {a.to ? <Link to={a.to} className="font-medium hover:underline">{a.name}</Link> : <span className="font-medium">{a.name}</span>}
                <span className="text-sm text-slate-600 flex-1 min-w-[12rem]">{a.message}</span>
                {a.at && <span className="text-xs text-slate-400">{fmtDate(a.at)}</span>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {erpSession ? <ErpSection state={e} /> : <NotConnected product="ERP-Ecom" to="/erp" />}
      <div className="h-8" />
      {hisabixOperator ? <HisabixSection state={h} /> : <NotConnected product="Hisabix" to="/hisabix/shops" />}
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

function SectionTitle({ children, to, asOf }: { children: string; to: string; asOf?: string }) {
  return (
    <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3 flex items-baseline gap-3">
      {children}
      <Link to={to} className="normal-case tracking-normal font-normal text-brand-dark underline">details</Link>
      {asOf && <span className="normal-case tracking-normal font-normal text-xs text-slate-400 ml-auto">as of {fmtDateTime(asOf)}</span>}
    </h2>
  );
}

function ErpSection({ state }: { state: { data: OperatorDashboard | null | undefined; error: string | null | undefined; loading: boolean } }) {
  const d = state.data;
  if (state.loading && !d) return <Loading />;
  if (state.error || !d) return <ErrorBox>ERP: {state.error}</ErrorBox>;
  const o = d.overview;
  const licenceIssues = o.licences.expiring + o.licences.grace + o.licences.expired;
  return (
    <section>
      <SectionTitle to="/erp" asOf={d.asOf}>ERP-Ecom</SectionTitle>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <Stat label="Workspaces (active / total)" value={`${num(o.workspaces.active)} / ${num(o.workspaces.total)}`} />
        <Stat label="New signups (7 / 30 days)" value={`${num(d.signups.last7Days)} / ${num(d.signups.last30Days)}`} />
        <Stat label="Using it (orders in 7 days)" value={num(d.activeWorkspaces.last7Days)} />
        <Stat label="People signed in (7 days)" value={num(d.activeUsers7Days)} />
        <Stat label="Orders (today / 7 / 30 days)" value={`${num(d.orders.today)} / ${num(d.orders.last7Days)} / ${num(d.orders.last30Days)}`} />
        <Stat label="POS sales (today / 30 days)" value={`${num(d.posSales.today)} / ${num(d.posSales.last30Days)}`} />
        <Stat label="Plan value / month (list price)" value={minor(d.planValue.monthlyMinor, d.planValue.currency)} />
        <Stat label="Received this month" value={minor(d.invoices.receivedThisMonthMinor)} />
        <Stat label="Unpaid invoices" value={`${num(d.invoices.openCount)} · ${minor(d.invoices.outstandingMinor)}`} />
        <Stat label="Overdue invoices" value={`${num(d.invoices.overdueCount)} · ${minor(d.invoices.overdueMinor)}`} tone={d.invoices.overdueCount ? 'red' : undefined} />
        <Stat label="Licences needing attention" value={num(licenceIssues)} tone={licenceIssues ? 'orange' : undefined} />
        <Stat label="Suspended / Hisabix sync failing" value={`${num(o.workspaces.suspended)} / ${num(d.hisabixSyncFailures)}`} tone={o.workspaces.suspended || d.hisabixSyncFailures ? 'red' : undefined} />
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <DailyBars title="Orders per day (all workspaces)" unit="orders" days={d.trend.map((t) => ({ date: t.date, value: t.orders }))} />
        <DailyBars title="New workspaces per day" unit="signups" days={d.trend.map((t) => ({ date: t.date, value: t.signups }))} />
      </div>
      {d.planValue.unpricedWorkspaces > 0 && (
        <p className="text-xs text-slate-500 mt-2">{d.planValue.unpricedWorkspaces} Enterprise workspace(s) have no list price and are not in the plan value.</p>
      )}
    </section>
  );
}

function HisabixSection({ state }: { state: { data: HisabixDashboard | null | undefined; error: string | null | undefined; loading: boolean } }) {
  const d = state.data;
  if (state.loading && !d) return <Loading />;
  if (state.error || !d) return <ErrorBox>Hisabix: {state.error}</ErrorBox>;
  const licence = d.shops.expired + d.shops.expiring_7d;
  return (
    <section>
      <SectionTitle to="/hisabix/shops" asOf={d.as_of}>Hisabix</SectionTitle>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <Stat label="Shops (active / total)" value={`${num(d.shops.active)} / ${num(d.shops.total)}`} />
        <Stat label="New shops (30 days)" value={num(d.shops.new_30d)} />
        <Stat label="Using it (bills in 7 days)" value={num(d.active_shops_7d)} />
        <Stat label="Phones (active / seen 24h)" value={`${num(d.devices.active)} / ${num(d.devices.seen_24h)}`} />
        <Stat label="Bills (today / 7 / 30 days)" value={`${num(d.bills.today)} / ${num(d.bills.last_7_days)} / ${num(d.bills.last_30_days)}`} />
        <Stat label="Sales (today / 30 days)" value={`${rupees(d.bills.sales_today)} / ${rupees(d.bills.sales_30_days)}`} />
        <Stat label="Voice bills (today / 30 days)" value={`${num(d.voice.today)} / ${num(d.voice.last_30_days)}`} />
        <Stat label="Licence expired / ending (7 days)" value={`${num(d.shops.expired)} / ${num(d.shops.expiring_7d)}`} tone={licence ? 'orange' : undefined} />
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <DailyBars title="Bills per day (all shops)" unit="bills" days={d.trend.map((t) => ({ date: t.date, value: t.bills }))} />
        <DailyBars title="Voice bills per day" unit="voice bills" days={d.trend.map((t) => ({ date: t.date, value: t.voice }))} />
      </div>
      <p className="text-xs text-slate-500 mt-2">Bills and sales count bills that have reached the server; a phone that is offline sends its bills when it reconnects.</p>
    </section>
  );
}
