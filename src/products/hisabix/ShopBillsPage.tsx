import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Mic } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, Card, ErrorBox, Input, Loading, Modal, Select } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { downloadCsv } from '@/lib/csv';
import { fmtDateTime, qty, rs } from '@/lib/format';
import { hisabix, type BillFilters, type BillRow } from './api';

const PAGE = 50;

/** Start of a Pakistan day (yyyy-mm-dd) as an ISO time. */
const pkStart = (day: string) => new Date(`${day}T00:00:00+05:00`).toISOString();
const nextDay = (day: string) => new Date(new Date(`${day}T00:00:00+05:00`).getTime() + 86_400_000).toISOString();

function StatusBadge({ s }: { s: BillRow['status'] }) {
  if (s === 'void') return <Badge tone="red">Cancelled</Badge>;
  if (s === 'return') return <Badge tone="orange">Return</Badge>;
  return <Badge tone="green">Bill</Badge>;
}

/** Read-only list of a shop's bills, as the app has sent them to the server. */
export function ShopBillsPage() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [open, setOpen] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const page = Number(params.get('page') ?? '0');
  const filters: BillFilters = {
    from: params.get('from') ? pkStart(params.get('from')!) : undefined,
    to: params.get('to') ? nextDay(params.get('to')!) : undefined,
    status: params.get('status') ?? undefined,
    device: params.get('device') ?? undefined,
    q: params.get('q') ?? undefined,
    cash_only: params.get('cash') === '1' || undefined,
  };
  const key = params.toString();
  const shop = useAsync(() => hisabix.getShop(id), [id]);
  const { data, error, loading } = useAsync(() => hisabix.listBills(id, { ...filters, limit: PAGE, offset: page * PAGE }), [id, key]);

  function set(k: string, v: string | null) {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next);
  }

  async function exportCsv() {
    setExporting(true);
    setExportError(null);
    try {
      const rows: BillRow[] = [];
      for (let offset = 0; offset < 5000; offset += 200) {
        const r = await hisabix.listBills(id, { ...filters, limit: 200, offset });
        rows.push(...r.bills);
        if (r.bills.length < 200) break;
      }
      downloadCsv(`${shop.data?.shop.code ?? 'shop'}-bills.csv`,
        ['Bill no', 'Date', 'Type', 'Customer', 'Subtotal', 'Discount', 'Total', 'Paid', 'Previous balance', 'Salesman', 'Voice'],
        rows.map((b) => [b.invoice_no, b.created_at, b.status, b.customer_name ?? 'Cash', b.subtotal, b.discount, b.total, b.paid,
          b.previous_balance, b.salesman ?? '', b.voice_transcript ?? '']));
    } catch (e) {
      setExportError(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  }

  const devices = shop.data?.devices.map((d) => d.code).filter((c, i, a) => c && a.indexOf(c) === i).sort() ?? [];
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE)) : 1;
  const pageTotal = data?.bills.filter((b) => b.status !== 'void').reduce((s, b) => s + Number(b.total), 0) ?? 0;

  return (
    <>
      <Link to={`/hisabix/shops/${id}`} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 mb-3">
        <ArrowLeft size={15} /> {shop.data?.shop.name ?? 'Shop'}
      </Link>
      <PageHeader
        title="Bills"
        subtitle={shop.data ? `${shop.data.shop.code} · read only, as received from the shop's devices` : undefined}
        actions={<Button variant="secondary" disabled={exporting} onClick={exportCsv}><Download size={16} /> {exporting ? 'Exporting…' : 'CSV (these filters)'}</Button>}
      />
      <div className="mb-4"><ErrorBox>{exportError}</ErrorBox></div>
      <Card>
        <div className="flex flex-wrap gap-3 items-end mb-4">
          <label className="text-sm">From<Input type="date" value={params.get('from') ?? ''} onChange={(e) => set('from', e.target.value)} /></label>
          <label className="text-sm">To<Input type="date" value={params.get('to') ?? ''} onChange={(e) => set('to', e.target.value)} /></label>
          <label className="text-sm">Type
            <Select value={params.get('status') ?? ''} onChange={(e) => set('status', e.target.value)}>
              <option value="">All</option>
              <option value="confirmed">Bills</option>
              <option value="return">Returns</option>
              <option value="void">Cancelled</option>
            </Select>
          </label>
          <label className="text-sm">Device
            <Select value={params.get('device') ?? ''} onChange={(e) => set('device', e.target.value)}>
              <option value="">All</option>
              {devices.map((d) => <option key={d} value={d}>{d}</option>)}
            </Select>
          </label>
          <label className="text-sm flex items-center gap-2 pb-2">
            <input type="checkbox" checked={params.get('cash') === '1'} onChange={(e) => set('cash', e.target.checked ? '1' : null)} /> Cash only
          </label>
          <form className="flex gap-2 flex-1 min-w-52" onSubmit={(e) => { e.preventDefault(); set('q', search.trim() || null); }}>
            <Input placeholder="Bill no or customer" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Button type="submit" variant="secondary">Search</Button>
          </form>
        </div>
        <ErrorBox>{error}</ErrorBox>
        {loading && !data ? <Loading /> : data && (
          <>
            <div className="text-sm text-slate-600 mb-2">
              {data.total.toLocaleString('en-PK')} bills · this page {rs(pageTotal)} (without cancelled)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500">
                  <tr>
                    <th className="pb-2 font-medium">Bill no</th><th className="pb-2 font-medium">Date</th><th className="pb-2 font-medium">Customer</th>
                    <th className="pb-2 font-medium text-right">Total</th><th className="pb-2 font-medium text-right">Paid</th>
                    <th className="pb-2 font-medium text-right">Udhaar</th><th className="pb-2 font-medium">Salesman</th><th className="pb-2 font-medium">Type</th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-slate-100 ${loading ? 'opacity-50' : ''}`}>
                  {data.bills.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => setOpen(b.id)}>
                      <td className="py-2 font-mono text-xs">{b.invoice_no} {b.voice_transcript && <Mic size={12} className="inline text-slate-400" />}</td>
                      <td className="py-2 text-slate-600 whitespace-nowrap">{fmtDateTime(b.created_at)}</td>
                      <td className="py-2">{b.customer_id ? b.customer_name : <span className="text-slate-500">Cash</span>}</td>
                      <td className="py-2 text-right">{rs(b.total)}</td>
                      <td className="py-2 text-right text-slate-600">{rs(b.paid)}</td>
                      <td className="py-2 text-right">{b.status === 'confirmed' && b.total - b.paid > 0.5 ? rs(b.total - b.paid) : <span className="text-slate-300">—</span>}</td>
                      <td className="py-2 text-slate-600">{b.salesman ?? '—'}</td>
                      <td className="py-2"><StatusBadge s={b.status} /></td>
                    </tr>
                  ))}
                  {data.bills.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-slate-500">No bills for these filters.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-end gap-2 mt-4 text-sm">
              <Button variant="ghost" disabled={page === 0} onClick={() => set('page', String(page - 1))}><ChevronLeft size={15} /> Newer</Button>
              <span className="text-slate-500">Page {page + 1} of {pages}</span>
              <Button variant="ghost" disabled={page + 1 >= pages} onClick={() => set('page', String(page + 1))}>Older <ChevronRight size={15} /></Button>
            </div>
          </>
        )}
      </Card>
      {open && <BillModal billId={open} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </>
  );
}

function BillModal({ billId, onClose, onOpen }: { billId: string; onClose: () => void; onOpen: (id: string) => void }) {
  const { data, error, loading } = useAsync(() => hisabix.getBill(billId), [billId]);
  const b = data?.bill;
  return (
    <Modal wide title={b ? `Bill ${b.invoice_no}` : 'Bill'} onClose={onClose}>
      <ErrorBox>{error}</ErrorBox>
      {loading && !data ? <Loading /> : data && b && (
        <>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-slate-500">Customer</div>
              <div className="font-medium">{data.customer?.name ?? b.customer_name ?? 'Cash customer'}</div>
              {data.customer?.phone && <div className="text-slate-600">{data.customer.phone}</div>}
            </div>
            <div className="sm:text-right">
              <div><StatusBadge s={b.status} /></div>
              <div className="text-slate-600 mt-1">{fmtDateTime(b.created_at)}</div>
              <div className="text-slate-600">Salesman: {b.salesman ?? '—'}</div>
              {data.original && <button className="text-blue-700 underline" onClick={() => onOpen(data.original!.id)}>Return of {data.original.invoice_no}</button>}
            </div>
          </div>
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500 border-b border-slate-100">
              <tr><th className="py-1 font-medium">#</th><th className="py-1 font-medium">Item</th><th className="py-1 font-medium text-right">Qty</th>
                <th className="py-1 font-medium text-right">Rate</th><th className="py-1 font-medium text-right">Disc</th><th className="py-1 font-medium text-right">Total</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((it, i) => (
                <tr key={i}>
                  <td className="py-1 text-slate-500">{i + 1}</td>
                  <td className="py-1">{it.description}</td>
                  <td className="py-1 text-right whitespace-nowrap">{qty(it.quantity)} {it.unit_name}</td>
                  <td className="py-1 text-right">{rs(it.rate)}</td>
                  <td className="py-1 text-right">{Number(it.discount ?? 0) ? rs(it.discount) : '—'}</td>
                  <td className="py-1 text-right">{rs(it.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm ml-auto max-w-xs">
            <dt className="text-slate-500">Subtotal</dt><dd className="text-right">{rs(b.subtotal)}</dd>
            <dt className="text-slate-500">Discount</dt><dd className="text-right">{rs(b.discount)}</dd>
            <dt className="font-semibold">Total</dt><dd className="text-right font-semibold">{rs(b.total)}</dd>
            {b.customer_id && <>
              <dt className="text-slate-500">Previous balance</dt><dd className="text-right">{rs(b.previous_balance)}</dd>
              <dt className="text-slate-500">Paid with bill</dt><dd className="text-right">{rs(data.payments.reduce((s, p) => s + Number(p.amount), 0))}</dd>
            </>}
          </dl>
          {data.payments.length > 0 && (
            <div className="text-sm">
              <div className="text-slate-500 mb-1">Payments on this bill</div>
              {data.payments.map((p, i) => (
                <div key={i}>{fmtDateTime(p.created_at)} · {rs(p.amount)} · {p.method}{p.note ? ` · ${p.note}` : ''}</div>
              ))}
            </div>
          )}
          {data.returns.length > 0 && (
            <div className="text-sm">
              <div className="text-slate-500 mb-1">Returns</div>
              {data.returns.map((r) => (
                <button key={r.id} className="block text-blue-700 underline" onClick={() => onOpen(r.id)}>{r.invoice_no} · {rs(r.total)}</button>
              ))}
            </div>
          )}
          {b.notes && <div className="text-sm"><span className="text-slate-500">Notes:</span> {b.notes}</div>}
          {b.voice_transcript && (
            <div className="text-sm rounded-lg bg-slate-50 p-3">
              <div className="text-slate-500 mb-1 flex items-center gap-1"><Mic size={13} /> What voice heard</div>
              {b.voice_transcript}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
