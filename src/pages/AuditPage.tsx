import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/Layout';
import { Badge, Card, ErrorBox, Loading, type Tone } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { fmtDateTime } from '@/lib/format';
import { hisabix, type AuditEntry } from '@/products/hisabix/api';

const LABELS: Record<string, [string, Tone]> = {
  create_shop: ['Shop created', 'green'],
  update_shop: ['Shop edited', 'slate'],
  set_licence: ['Licence changed', 'blue'],
  block_shop: ['Blocked', 'red'],
  unblock_shop: ['Unblocked', 'green'],
  remove_device: ['Device removed', 'orange'],
  restore_device: ['Device restored', 'slate'],
  reset_password: ['Password reset', 'orange'],
  disable_user: ['User disabled', 'red'],
  enable_user: ['User enabled', 'green'],
};

function describe(e: AuditEntry): string {
  const d = e.details as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  switch (e.action) {
    case 'set_licence': {
      const parts: string[] = [];
      if (d.to?.licence_expires_at) parts.push(`until ${new Date(d.to.licence_expires_at).toLocaleDateString('en-PK')}`);
      if (d.to?.max_devices != null) parts.push(`${d.to.max_devices} devices`);
      if (d.note) parts.push(`“${d.note}”`);
      return parts.join(' · ');
    }
    case 'block_shop': return d.reason ? `“${d.reason}”` : '';
    case 'create_shop': return `${d.code} · ${d.owner_email}`;
    case 'remove_device':
    case 'restore_device': return `${d.code} ${d.device_name ?? ''}`;
    case 'reset_password':
    case 'disable_user':
    case 'enable_user': return d.user ?? '';
    case 'update_shop': return Object.keys(d).join(', ');
    default: return '';
  }
}

export function AuditList({ entries, showShop = true }: { entries: AuditEntry[]; showShop?: boolean }) {
  if (!entries.length) return <p className="text-sm text-slate-500">No changes yet.</p>;
  return (
    <table className="w-full text-sm">
      <tbody className="divide-y divide-slate-100">
        {entries.map((e) => {
          const [label, tone] = LABELS[e.action] ?? [e.action, 'slate' as Tone];
          return (
            <tr key={e.id}>
              <td className="py-2 pr-4 text-slate-500 whitespace-nowrap">{fmtDateTime(e.at)}</td>
              <td className="py-2 pr-4"><Badge tone={tone}>{label}</Badge></td>
              {showShop && (
                <td className="py-2 pr-4">
                  {e.shop_id && e.shops ? <Link className="hover:underline" to={`/hisabix/shops/${e.shop_id}`}>{e.shops.name} <span className="text-slate-400">{e.shops.code}</span></Link> : '—'}
                </td>
              )}
              <td className="py-2 pr-4 text-slate-600">{describe(e)}</td>
              <td className="py-2 text-slate-500 text-right whitespace-nowrap">by {e.operator ?? '—'}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function AuditPage() {
  const { data, error, loading } = useAsync(() => hisabix.audit(), []);
  return (
    <>
      <PageHeader title="Audit log" subtitle="Every change made from this panel (latest 200)" />
      <ErrorBox>{error}</ErrorBox>
      {loading && !data ? <Loading /> : <Card><AuditList entries={data ?? []} /></Card>}
    </>
  );
}
