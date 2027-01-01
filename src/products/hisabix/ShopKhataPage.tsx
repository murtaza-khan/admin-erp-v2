import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Button, Card, ErrorBox, Input, Loading, Select, Stat } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { downloadCsv } from '@/lib/csv';
import { ago, fmtDate, rs } from '@/lib/format';
import { hisabix } from './api';

/** Read-only khata: each customer of the shop with the balance the app shows. */
export function ShopKhataPage() {
  const { id = '' } = useParams();
  const shop = useAsync(() => hisabix.getShop(id), [id]);
  const { data, error, loading } = useAsync(() => hisabix.listCustomers(id), [id]);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'balance' | 'name' | 'last'>('balance');

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = (data ?? []).filter((c) => !s || c.name.toLowerCase().includes(s) || (c.phone ?? '').replace(/\D/g, '').includes(s.replace(/\D/g, '') || '∅'));
    return [...list].sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name)
        : sort === 'last' ? (b.last_bill_at ?? '').localeCompare(a.last_bill_at ?? '')
          : b.balance - a.balance);
  }, [data, q, sort]);

  const owed = (data ?? []).filter((c) => c.balance > 0.5);
  const totalOwed = owed.reduce((s, c) => s + c.balance, 0);
  const advance = (data ?? []).filter((c) => c.balance < -0.5).reduce((s, c) => s - c.balance, 0);

  return (
    <>
      <Link to={`/hisabix/shops/${id}`} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 mb-3">
        <ArrowLeft size={15} /> {shop.data?.shop.name ?? 'Shop'}
      </Link>
      <PageHeader
        title="Khata (customers)"
        subtitle={shop.data ? `${shop.data.shop.code} · read only` : undefined}
        actions={data && (
          <Button variant="secondary" onClick={() => downloadCsv(`${shop.data?.shop.code ?? 'shop'}-khata.csv`,
            ['Customer', 'Phone', 'Address', 'Opening balance', 'Balance', 'Last bill', 'Added'],
            rows.map((c) => [c.name, c.phone ?? '', c.address ?? '', c.opening_balance, c.balance, c.last_bill_at ?? '', c.created_at]))}>
            <Download size={16} /> CSV
          </Button>
        )}
      />
      <ErrorBox>{error}</ErrorBox>
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="grid sm:grid-cols-3 gap-4 mb-6">
            <Stat label="Customers" value={data.length.toLocaleString('en-PK')} />
            <Stat label={`Owed to the shop (${owed.length} customers)`} value={rs(totalOwed)} />
            <Stat label="Advance held for customers" value={rs(advance)} />
          </div>
          <Card>
            <div className="flex flex-wrap gap-3 mb-4">
              <Input className="max-w-xs" placeholder="Name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
              <Select className="max-w-xs" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                <option value="balance">Highest balance first</option>
                <option value="last">Latest bill first</option>
                <option value="name">Name A–Z</option>
              </Select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500">
                  <tr><th className="pb-2 font-medium">Customer</th><th className="pb-2 font-medium">Phone</th>
                    <th className="pb-2 font-medium text-right">Balance</th><th className="pb-2 font-medium">Last bill</th><th className="pb-2 font-medium">Added</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2">
                        <Link className="hover:underline" to={`/hisabix/shops/${id}/bills?q=${encodeURIComponent(c.name)}`}>{c.name}</Link>
                        {!c.is_active && <span className="text-xs text-slate-400"> (hidden)</span>}
                      </td>
                      <td className="py-2 text-slate-600">{c.phone ?? '—'}</td>
                      <td className={`py-2 text-right font-medium ${c.balance > 0.5 ? 'text-red-700' : c.balance < -0.5 ? 'text-green-700' : 'text-slate-400'}`}>
                        {c.balance < -0.5 ? `${rs(-c.balance)} advance` : rs(c.balance)}
                      </td>
                      <td className="py-2 text-slate-600">{c.last_bill_at ? ago(c.last_bill_at) : '—'}</td>
                      <td className="py-2 text-slate-600">{fmtDate(c.created_at)}</td>
                    </tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-slate-500">No customers.</td></tr>}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
