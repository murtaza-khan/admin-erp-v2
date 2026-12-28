import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mic, RefreshCw } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { Badge, Button, Card, ErrorBox, Loading, type Tone } from '@/components/ui';
import { ago, fmtDate, fmtDateTime } from '@/lib/format';
import { useAsync } from '@/lib/useAsync';
import { hisabix, licenceState } from '@/products/hisabix/api';
import { erp } from './api';
import type { HisabixSyncStatus } from './types';

const SYNC_BADGE: Record<HisabixSyncStatus['state'], { label: string; tone: Tone }> = {
  ok: { label: 'In sync', tone: 'green' },
  failed: { label: 'Sync failed', tone: 'red' },
  never: { label: 'Not sent yet', tone: 'orange' },
  not_configured: { label: 'Sync off', tone: 'slate' },
};

/**
 * The Hisabix shop that belongs to this ERP workspace, and whether Hisabix has
 * the workspace's latest state.
 *
 * The shop follows the ERP: the API pushes "may bill / blocked, and until
 * when" on every plan, licence or status change. This card shows what the ERP
 * says, what the last push did, and re-sends it on demand — needed once right
 * after linking a shop, and after a push that failed.
 */
export function HisabixLinkCard({
  workspaceId,
  workspaceName,
  hisabixIncluded,
  sync,
  onSynced,
}: {
  workspaceId: string;
  workspaceName: string;
  hisabixIncluded: boolean;
  sync: HisabixSyncStatus;
  onSynced: () => Promise<void> | void;
}) {
  const { hisabixOperator } = useAuth();
  const linked = useAsync(
    () => (hisabixOperator ? hisabix.findByErpWorkspace(workspaceId) : Promise.resolve(null)),
    [workspaceId, hisabixOperator?.email],
  );
  const [busy, setBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  async function syncNow() {
    setBusy(true);
    setSyncError(null);
    try {
      await erp.syncHisabix(workspaceId);
      await Promise.all([onSynced(), linked.reload()]);
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : 'Sync failed');
    } finally {
      setBusy(false);
    }
  }

  const badge = SYNC_BADGE[sync.state];
  return (
    <Card title={<span className="flex items-center gap-2"><Mic size={16} /> Hisabix</span>}>
      <div className="space-y-3 text-sm">
        <div className="text-slate-700">
          ERP says:{' '}
          {sync.blockReason ? (
            <span className="text-red-700">blocked — {sync.blockReason}</span>
          ) : sync.licenceExpiresAt ? (
            <>may bill until <b>{fmtDate(sync.licenceExpiresAt)}</b></>
          ) : (
            <>may bill, no expiry</>
          )}
        </div>

        {!hisabixOperator ? (
          <p className="text-slate-600">Sign in to Hisabix to see or create this customer's shop.</p>
        ) : linked.loading && !linked.data ? (
          <Loading />
        ) : linked.error ? (
          <ErrorBox>{linked.error}</ErrorBox>
        ) : linked.data ? (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link className="font-medium underline" to={`/hisabix/shops/${linked.data.id}`}>{linked.data.name}</Link>
              <span className="text-slate-500">{linked.data.code}</span>
              <Badge tone={licenceState(linked.data).tone}>{licenceState(linked.data).label}</Badge>
            </div>
            <div className="text-slate-600">{linked.data.max_devices} devices allowed</div>
          </div>
        ) : hisabixIncluded ? (
          <>
            <p className="text-slate-600">This plan includes the Hisabix voice billing app. No Hisabix shop is linked yet.</p>
            <Link to={`/hisabix/shops/new?name=${encodeURIComponent(workspaceName)}&erpWorkspaceId=${encodeURIComponent(workspaceId)}`}>
              <Button variant="secondary">Create Hisabix shop</Button>
            </Link>
          </>
        ) : (
          <p className="text-slate-600">This plan does not include Hisabix, and no shop is linked.</p>
        )}

        <div className="border-t border-slate-100 pt-3 space-y-2">
          <div className="flex items-center gap-2">
            <Badge tone={badge.tone}>{badge.label}</Badge>
            {sync.lastSuccessAt && <span className="text-xs text-slate-500">last sent {ago(sync.lastSuccessAt)}</span>}
          </div>
          {sync.state === 'failed' && sync.lastError && (
            <p className="text-xs text-red-700">
              {sync.lastError}. The shop keeps the state from the last successful push.
              {sync.nextRetryAt && ` The server tries again by itself at ${fmtDateTime(sync.nextRetryAt)}.`}
            </p>
          )}
          {sync.state === 'not_configured' ? (
            <p className="text-xs text-slate-500">
              The ERP API has no HISABIX_SYNC_URL / HISABIX_SYNC_SECRET, so plan changes do not reach Hisabix.
            </p>
          ) : (
            <Button variant="secondary" disabled={busy} onClick={syncNow}>
              <RefreshCw size={15} className={busy ? 'animate-spin' : undefined} /> {busy ? 'Sending…' : 'Sync now'}
            </Button>
          )}
          <ErrorBox>{syncError}</ErrorBox>
        </div>
      </div>
    </Card>
  );
}
