import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Button, Card, ErrorBox, Input, Loading, Select, Stat } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { downloadCsv } from '@/lib/csv';
import { ago, fmtDate, qty, rs } from '@/lib/format';
import { hisabix } from './api';

/** Read-only list of the shop's items ("Meri Items" in the app). */
export function ShopItemsPage() {
  const { id = '' } = useParams();
  const shop = useAsync(() => hisabix.getShop(id), [id]);
  const { data, error, loading } = useAsync(() => hisabix.listProducts(id), [id]);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'sold' | 'name' | 'new'>('sold');
  const [hidden, setHidden] = useState(false);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = (data ?? []).filter((p) => (hidden || p.is_active)
      && (!s || p.name.toLowerCase().includes(s) || p.aliases.some((a) => a.toLowerCase().includes(s))));
    return [...list].sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name)
        : sort === 'new' ? b.created_at.localeCompare(a.created_at)
          : (b.sold_90d?.times ?? 0) - (a.sold_90d?.times ?? 0) || a.name.localeCompare(b.name));
  }, [data, q, sort, hidden]);

  const active = (data ?? []).filter((p) => p.is_active);
  const sold = active.filter((p) => p.sold_90d).length;

  return (
    <>
      <Link to={`/hisabix/shops/${id}`} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 mb-3">
        <ArrowLeft size={15} /> {shop.data?.shop.name ?? 'Shop'}
      </Link>
      <PageHeader
        title="Items"
        subtitle={shop.data ? `${shop.data.shop.code} · read only (the app's "Meri Items")` : undefined}
        actions={data && (
          <Button variant="secondary" onClick={() => downloadCsv(`${shop.data?.shop.code ?? 'shop'}-items.csv`,
            ['Item', 'Base unit', 'Other units', 'Other names', 'Times billed (90 days)', 'Last rate', 'Last billed', 'Added', 'Hidden'],
            rows.map((p) => [p.name, p.base_unit, p.units.map((u) => `${u.name} (${u.factor})`).join('; '), p.aliases.join('; '),
              p.sold_90d?.times ?? 0, p.sold_90d ? `${p.sold_90d.last_rate} / ${p.sold_90d.last_unit}` : '', p.sold_90d?.last_at ?? '',
              p.created_at, p.is_active ? '' : 'yes']))}>
            <Download size={16} /> CSV
          </Button>
        )}
      />
      <ErrorBox>{error}</ErrorBox>
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="grid sm:grid-cols-3 gap-4 mb-6">
            <Stat label="Items" value={active.length.toLocaleString('en-PK')} />
            <Stat label="Billed in 90 days" value={sold.toLocaleString('en-PK')} />
            <Stat label="Never billed in 90 days" value={(active.length - sold).toLocaleString('en-PK')} />
          </div>
          <Card>
            <div className="flex flex-wrap gap-3 items-center mb-4">
              <Input className="max-w-xs" placeholder="Item or other name" value={q} onChange={(e) => setQ(e.target.value)} />
              <Select className="max-w-xs" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                <option value="sold">Most billed first</option>
                <option value="new">Newest first</option>
                <option value="name">Name A–Z</option>
              </Select>
              <label className="text-sm flex items-center gap-2">
                <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /> Show hidden items
              </label>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500">
                  <tr><th className="pb-2 font-medium">Item</th><th className="pb-2 font-medium">Units</th><th className="pb-2 font-medium">Other names (voice)</th>
                    <th className="pb-2 font-medium text-right">Billed (90d)</th><th className="pb-2 font-medium text-right">Last rate</th>
                    <th className="pb-2 font-medium">Last billed</th><th className="pb-2 font-medium">Added</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((p) => (
                    <tr key={p.id} className="align-top">
                      <td className="py-2 font-medium">{p.name}{!p.is_active && <span className="text-xs text-slate-400 font-normal"> (hidden)</span>}</td>
                      <td className="py-2 text-slate-600">
                        {p.base_unit}
                        {p.units.map((u) => <div key={u.name} className="text-xs">{u.name} = {qty(u.factor)} {p.base_unit}</div>)}
                      </td>
                      <td className="py-2 text-slate-600 text-xs">{p.aliases.length ? p.aliases.join(', ') : '—'}</td>
                      <td className="py-2 text-right">{p.sold_90d?.times ?? 0}</td>
                      <td className="py-2 text-right text-slate-600 whitespace-nowrap">{p.sold_90d ? `${rs(p.sold_90d.last_rate)} / ${p.sold_90d.last_unit}` : '—'}</td>
                      <td className="py-2 text-slate-600">{p.sold_90d ? ago(p.sold_90d.last_at) : '—'}</td>
                      <td className="py-2 text-slate-600">{fmtDate(p.created_at)}</td>
                    </tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-slate-500">No items.</td></tr>}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
