import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { Badge, Button, Card, ErrorBox } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { ago, fmtDateTime } from '@/lib/format';
import { hisabix, type SeqSummary, type SyncDevice } from './api';

const DAY = 86_400_000;

/** What the server can tell about each device's sync, without any help from the app:
 *  when it last checked in, when its last bill arrived, and bill numbers missing
 *  on the server (each device counts its bills 1, 2, 3…). */
function health(d: SyncDevice): { tone: 'green' | 'orange' | 'red' | 'slate'; label: string } {
  if (!d.is_active) return { tone: 'slate', label: 'Removed' };
  if (d.bills.missing_count + d.returns.missing_count > 0) return { tone: 'red', label: 'Bills missing' };
  const seen = d.last_seen_at ? Date.now() - new Date(d.last_seen_at).getTime() : Infinity;
  if (seen > 3 * DAY) return { tone: 'orange', label: 'Not seen 3+ days' };
  const lastBill = d.bills.last_at ? new Date(d.bills.last_at).getTime() : 0;
  const lastSeen = d.last_seen_at ? new Date(d.last_seen_at).getTime() : 0;
  // Online every day but no bill for 2+ days after: may be stuck (or simply not used).
  if (d.bills.count > 0 && lastSeen - lastBill > 2 * DAY) return { tone: 'orange', label: 'Online, no new bills' };
  return { tone: 'green', label: 'OK' };
}

function Missing({ s, prefix }: { s: SeqSummary; prefix: string }) {
  if (!s.missing_count) return null;
  const shown = s.missing.map((n) => `${prefix}${String(n).padStart(6, '0')}`).join(', ');
  return (
    <div className="text-xs text-red-700 mt-1">
      Missing {s.missing_count}: {shown}{s.missing_count > s.missing.length ? '…' : ''}
    </div>
  );
}

export function SyncCheckCard({ shopId }: { shopId: string }) {
  const { data, error, loading, reload } = useAsync(() => hisabix.syncCheck(shopId), [shopId]);
  const problems = data?.devices.filter((d) => ['red', 'orange'].includes(health(d).tone)).length ?? 0;
  return (
    <Card
      title={<>Sync check {data && (problems ? <Badge tone="red">{problems} to look at</Badge> : <Badge tone="green">All OK</Badge>)}</>}
      className="xl:col-span-3"
      actions={<Button variant="ghost" disabled={loading} onClick={() => void reload()}><RefreshCw size={15} /> Refresh</Button>}
    >
      <p className="text-xs text-slate-500 mb-3">
        From the server only. <b>Bills missing</b>: a device made bill numbers that have not reached the server (still on the device, or lost).
        It cannot see other unsent changes (payments, customers, items) on a device.
      </p>
      <ErrorBox>{error}</ErrorBox>
      {data && (
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="pb-2 font-medium">Device</th>
              <th className="pb-2 font-medium">Last online</th>
              <th className="pb-2 font-medium">App</th>
              <th className="pb-2 font-medium">Bills on server</th>
              <th className="pb-2 font-medium">Last bill received</th>
              <th className="pb-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.devices.map((d) => {
              const h = health(d);
              return (
                <tr key={d.code} className="align-top">
                  <td className="py-2">
                    <Link className="font-mono hover:underline" to={`/hisabix/shops/${shopId}/bills?device=${d.code}`}>{d.code}</Link>
                    <div className="text-xs text-slate-500">{d.device_name ?? '—'}</div>
                  </td>
                  <td className="py-2 text-slate-600" title={fmtDateTime(d.last_seen_at)}>{ago(d.last_seen_at)}</td>
                  <td className="py-2 text-slate-600">{d.app_version ? `v${d.app_version}` : '—'}</td>
                  <td className="py-2">
                    {d.bills.count} bills{d.returns.count ? `, ${d.returns.count} returns` : ''}
                    {d.bills.highest > 0 && <span className="text-slate-400"> (up to #{d.bills.highest})</span>}
                    <Missing s={d.bills} prefix="" />
                    <Missing s={d.returns} prefix="R" />
                  </td>
                  <td className="py-2 text-slate-600" title={fmtDateTime(d.bills.last_at)}>{d.bills.last_at ? ago(d.bills.last_at) : '—'}</td>
                  <td className="py-2"><Badge tone={h.tone}>{h.label}</Badge></td>
                </tr>
              );
            })}
            {data.devices.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-500">No device yet.</td></tr>}
          </tbody>
        </table>
      )}
      {data && data.other_bills > 0 && (
        <p className="text-xs text-slate-500 mt-3">{data.other_bills} older bills use a number without a device code (made before device codes).</p>
      )}
    </Card>
  );
}
