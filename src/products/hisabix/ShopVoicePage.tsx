import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Mic } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, Card, ErrorBox, Input, Loading } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { fmtDateTime, qty, rs } from '@/lib/format';
import { hisabix } from './api';

const PAGE = 20;
const pkStart = (day: string) => new Date(`${day}T00:00:00+05:00`).toISOString();
const nextDay = (day: string) => new Date(new Date(`${day}T00:00:00+05:00`).getTime() + 86_400_000).toISOString();
const daysAgo = (n: number) => new Date(Date.now() + 5 * 3_600_000 - n * 86_400_000).toISOString().slice(0, 10);

/** Voice bills: what voice heard next to the bill that was saved. Lines added
 *  as new items ("New") are often voice mishearing an existing item's name. */
export function ShopVoicePage() {
  const { id = '' } = useParams();
  const [from, setFrom] = useState(daysAgo(30));
  const [to, setTo] = useState(daysAgo(0));
  const [page, setPage] = useState(0);
  const shop = useAsync(() => hisabix.getShop(id), [id]);
  const { data, error, loading } = useAsync(
    () => hisabix.listVoiceBills(id, { from: pkStart(from), to: nextDay(to), limit: PAGE, offset: page * PAGE }),
    [id, from, to, page],
  );
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE)) : 1;
  const newLines = data?.bills.reduce((n, b) => n + b.items.filter((i) => i.is_new).length, 0) ?? 0;
  const allLines = data?.bills.reduce((n, b) => n + b.items.length, 0) ?? 0;

  return (
    <>
      <Link to={`/hisabix/shops/${id}`} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 mb-3">
        <ArrowLeft size={15} /> {shop.data?.shop.name ?? 'Shop'}
      </Link>
      <PageHeader title="Voice bills" subtitle="What voice heard, and the bill that was saved (only bills that were saved; failed voice tries are not kept)" />
      <Card>
        <div className="flex flex-wrap gap-3 items-end mb-4">
          <label className="text-sm">From<Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} /></label>
          <label className="text-sm">To<Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} /></label>
          {data && (
            <span className="text-sm text-slate-600 pb-2">
              {data.total} voice bills · this page: {newLines} of {allLines} lines added as a new item
            </span>
          )}
        </div>
        <ErrorBox>{error}</ErrorBox>
        {loading && !data ? <Loading /> : data && (
          <div className={`space-y-4 ${loading ? 'opacity-50' : ''}`}>
            {data.bills.map((b) => (
              <div key={b.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm mb-2">
                  <Link className="font-mono text-xs hover:underline" to={`/hisabix/shops/${id}/bills?q=${encodeURIComponent(b.invoice_no)}`}>{b.invoice_no}</Link>
                  <span className="text-slate-500">{fmtDateTime(b.created_at)}</span>
                  <span>{b.customer_name ?? 'Cash'}</span>
                  <span className="font-medium">{rs(b.total)}</span>
                  {b.salesman && <span className="text-slate-500">by {b.salesman}</span>}
                  {b.status !== 'confirmed' && <Badge tone={b.status === 'void' ? 'red' : 'orange'}>{b.status === 'void' ? 'Cancelled' : 'Return'}</Badge>}
                </div>
                <div className="grid md:grid-cols-2 gap-3">
                  <div className="rounded bg-slate-50 p-2 text-sm">
                    <div className="text-xs text-slate-500 mb-1 flex items-center gap-1"><Mic size={12} /> Heard</div>
                    {b.voice_transcript}
                  </div>
                  <table className="text-sm w-full">
                    <tbody className="divide-y divide-slate-100">
                      {b.items.map((it, i) => (
                        <tr key={i}>
                          <td className="py-1">{it.description} {it.is_new && <Badge tone="orange">New</Badge>}</td>
                          <td className="py-1 text-right whitespace-nowrap text-slate-600">{qty(it.quantity)} {it.unit_name}</td>
                          <td className="py-1 text-right whitespace-nowrap">{rs(it.rate)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
            {data.bills.length === 0 && <p className="py-8 text-center text-slate-500">No voice bills in these dates.</p>}
            <div className="flex items-center justify-end gap-2 text-sm">
              <Button variant="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={15} /> Newer</Button>
              <span className="text-slate-500">Page {page + 1} of {pages}</span>
              <Button variant="ghost" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Older <ChevronRight size={15} /></Button>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
