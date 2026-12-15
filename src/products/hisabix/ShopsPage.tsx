import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, ErrorBox, Input, Loading, Select } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { useAsync } from '@/lib/useAsync';
import { ago, fmtDate } from '@/lib/format';
import { BUSINESS_TYPES, hisabix, licenceState } from './api';

export function ShopsPage() {
  const { operator } = useAuth();
  const nav = useNavigate();
  const { data, error, loading, reload } = useAsync(() => hisabix.listShops(), []);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data ?? []).filter((s) => {
      const st = licenceState(s);
      if (filter === 'blocked' && s.status !== 'blocked') return false;
      if (filter === 'attention' && st.tone === 'green') return false;
      if (!t) return true;
      return [s.name, s.code, s.phone, s.owner_name, s.owner_email].some((v) => v?.toLowerCase().includes(t));
    });
  }, [data, q, filter]);

  return (
    <>
      <PageHeader
        title="Hisabix shops"
        subtitle="Licences, devices and voice usage"
        actions={
          <>
            <Button variant="secondary" onClick={reload} disabled={loading}>
              <RefreshCw size={16} /> Refresh
            </Button>
            {operator?.role === 'owner' && (
              <Button onClick={() => nav('/hisabix/shops/new')}>
                <Plus size={16} /> New shop
              </Button>
            )}
          </>
        }
      />
      <div className="flex flex-wrap gap-3 mb-4">
        <Input className="max-w-sm" placeholder="Search name, code, phone, owner…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select className="max-w-52" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All shops</option>
          <option value="attention">Needs attention</option>
          <option value="blocked">Blocked</option>
        </Select>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {loading && !data ? (
        <Loading />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                {['Shop', 'Owner', 'Type', 'Licence', 'Devices', 'Last seen', 'Voice 30d'].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((s) => {
                const st = licenceState(s);
                return (
                  <tr key={s.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => nav(`/hisabix/shops/${s.id}`)}>
                    <td className="px-4 py-3">
                      <Link to={`/hisabix/shops/${s.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                        {s.name}
                      </Link>
                      <div className="text-xs text-slate-500">{s.code}{s.phone ? ` · ${s.phone}` : ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{s.owner_name ?? '—'}</div>
                      <div className="text-xs text-slate-500">{s.owner_email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{BUSINESS_TYPES[s.business_type]?.split(' /')[0] ?? s.business_type}</td>
                    <td className="px-4 py-3">
                      <Badge tone={st.tone}>{st.label}</Badge>
                      <div className="text-xs text-slate-500 mt-1">until {fmtDate(s.licence_expires_at)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={s.devices_active >= s.max_devices ? 'text-amber-700 font-medium' : ''}>
                        {s.devices_active} / {s.max_devices}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{ago(s.last_seen_at)}</td>
                    <td className="px-4 py-3">{s.voice_30d}</td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">No shops match.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
