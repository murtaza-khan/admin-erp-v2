import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { DailyBars } from '@/components/DailyBars';
import { Button, Card, ErrorBox, Input, Loading, Select, Stat } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { downloadCsv } from '@/lib/csv';
import { qty, rs } from '@/lib/format';
import { hisabix, type ReportDay } from './api';

const pkStart = (day: string) => new Date(`${day}T00:00:00+05:00`).toISOString();
const nextDay = (day: string) => new Date(new Date(`${day}T00:00:00+05:00`).getTime() + 86_400_000).toISOString();
const pkToday = () => new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10);
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Every day from [from] to [to], so the chart shows days without bills as zero. */
function fill(per: ReportDay[], from: string, to: string): ReportDay[] {
  const by = new Map(per.map((d) => [d.day, d]));
  const out: ReportDay[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    out.push(by.get(d) ?? { day: d, bills: 0, sale: 0, cash_sale: 0, credit_sale: 0, returns: 0, discount: 0, voice_bills: 0, received: 0, paid_at_bill: 0 });
  }
  return out;
}

/** Read-only sales report of one shop, worked out from the bills on the server. */
export function ShopReportPage() {
  const { id = '' } = useParams();
  const [preset, setPreset] = useState('30');
  const [from, setFrom] = useState(addDays(pkToday(), -29));
  const [to, setTo] = useState(pkToday());
  const shop = useAsync(() => hisabix.getShop(id), [id]);
  const { data, error, loading } = useAsync(() => hisabix.shopReport(id, pkStart(from), nextDay(to)), [id, from, to]);

  function choose(v: string) {
    setPreset(v);
    const today = pkToday();
    if (v === 'today') { setFrom(today); setTo(today); }
    else if (v === 'month') { setFrom(`${today.slice(0, 8)}01`); setTo(today); }
    else if (v !== 'custom') { setFrom(addDays(today, -(Number(v) - 1))); setTo(today); }
  }

  const days = data ? fill(data.per_day, from, to) : [];
  const t = data?.totals;

  return (
    <>
      <Link to={`/hisabix/shops/${id}`} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 mb-3">
        <ArrowLeft size={15} /> {shop.data?.shop.name ?? 'Shop'}
      </Link>
      <PageHeader
        title="Reports"
        subtitle={shop.data ? `${shop.data.shop.code} · from the bills on the server (Pakistan days)` : undefined}
        actions={data && (
          <Button variant="secondary" onClick={() => downloadCsv(`${shop.data?.shop.code ?? 'shop'}-report-${from}-${to}.csv`,
            ['Day', 'Bills', 'Sale', 'Cash sale', 'Udhaar sale', 'Returns', 'Discount', 'Voice bills', 'Paid with bills', 'Wasooli (khata)'],
            days.map((d) => [d.day, d.bills, d.sale, d.cash_sale, d.credit_sale, d.returns, d.discount, d.voice_bills, d.paid_at_bill, d.received]))}>
            <Download size={16} /> CSV per day
          </Button>
        )}
      />
      <div className="flex flex-wrap gap-3 items-end mb-6">
        <label className="text-sm">Period
          <Select value={preset} onChange={(e) => choose(e.target.value)}>
            <option value="today">Today</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="month">This month</option>
            <option value="90">Last 90 days</option>
            <option value="custom">Custom</option>
          </Select>
        </label>
        <label className="text-sm">From<Input type="date" value={from} onChange={(e) => { setPreset('custom'); setFrom(e.target.value); }} /></label>
        <label className="text-sm">To<Input type="date" value={to} onChange={(e) => { setPreset('custom'); setTo(e.target.value); }} /></label>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {loading && !data ? <Loading /> : data && t && (
        <div className={loading ? 'opacity-50' : ''}>
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
            <Stat label={`Sale (${t.bills} bills)`} value={rs(t.sale)} />
            <Stat label="Cash sale / Udhaar sale" value={<span className="text-xl">{rs(t.cash_sale)} / {rs(t.credit_sale)}</span>} />
            <Stat label="Money in (with bills + wasooli)" value={rs(t.paid_at_bill + t.received + t.cash_sale)} />
            <Stat label="Returns / Cancelled bills" value={<span className="text-xl">{rs(Math.abs(t.returns))} / {t.cancelled}</span>} />
            <Stat label="Wasooli on khata" value={rs(t.received)} />
            <Stat label="Discount given" value={rs(t.discount)} />
            <Stat label="Voice bills" value={`${t.voice_bills} of ${t.bills}${t.bills ? ` (${Math.round((t.voice_bills / t.bills) * 100)}%)` : ''}`} />
            <Stat label="Average bill" value={rs(t.bills ? t.sale / t.bills : 0)} />
          </div>
          <div className="grid lg:grid-cols-2 gap-4 mb-6">
            <DailyBars title="Sale per day (Rs)" unit="Rs" days={days.map((d) => ({ date: d.day, value: Math.round(d.sale) }))} />
            <DailyBars title="Bills per day" unit="bills" days={days.map((d) => ({ date: d.day, value: d.bills }))} />
          </div>
          <div className="grid xl:grid-cols-2 gap-6">
            <Card title="Salesmen">
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500"><tr><th className="pb-2 font-medium">Name</th><th className="pb-2 font-medium text-right">Bills</th><th className="pb-2 font-medium text-right">Sale</th><th className="pb-2 font-medium text-right">By voice</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.salesmen.map((s) => (
                    <tr key={s.name}><td className="py-2">{s.name}</td><td className="py-2 text-right">{s.bills}</td><td className="py-2 text-right">{rs(s.sale)}</td><td className="py-2 text-right">{s.voice_bills}</td></tr>
                  ))}
                  {data.salesmen.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-500">No bills.</td></tr>}
                </tbody>
              </table>
            </Card>
            <Card title="Top items (by amount)">
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500"><tr><th className="pb-2 font-medium">Item</th><th className="pb-2 font-medium">Quantity</th><th className="pb-2 font-medium text-right">Bills</th><th className="pb-2 font-medium text-right">Amount</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.top_items.map((it, i) => (
                    <tr key={i}>
                      <td className="py-2">{it.name}</td>
                      <td className="py-2 text-slate-600">{Object.entries(it.qty).map(([u, n]) => `${qty(n)} ${u}`).join(', ')}</td>
                      <td className="py-2 text-right">{it.times}</td>
                      <td className="py-2 text-right">{rs(it.amount)}</td>
                    </tr>
                  ))}
                  {data.top_items.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-500">No items sold.</td></tr>}
                </tbody>
              </table>
              {data.lines_truncated && <p className="text-xs text-amber-700 mt-2">Very many lines: only the first 50,000 counted. Choose fewer days.</p>}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
