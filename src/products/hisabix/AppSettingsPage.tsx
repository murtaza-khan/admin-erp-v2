import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/Layout';
import { Button, Card, ErrorBox, Field, Input, Loading, Textarea } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { useAsync } from '@/lib/useAsync';
import { fmtDateTime, toDateInput } from '@/lib/format';
import { hisabix } from './api';

/** Settings for every Hisabix shop: the minimum app build and a notice shown in the app. */
export function AppSettingsPage() {
  const { hisabixOperator } = useAuth();
  const isOwner = hisabixOperator?.role === 'owner';
  const { data, error, loading, reload } = useAsync(() => hisabix.getPlatform(), []);
  const [minBuild, setMinBuild] = useState('');
  const [notice, setNotice] = useState('');
  const [until, setUntil] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!data) return;
    setMinBuild(data.min_app_build == null ? '' : String(data.min_app_build));
    setNotice(data.notice ?? '');
    setUntil(data.notice_until ? toDateInput(data.notice_until) : '');
  }, [data]);

  async function save() {
    setBusy(true); setSaveError(null); setSaved(false);
    try {
      await hisabix.setPlatform({
        min_app_build: minBuild.trim() === '' ? null : Number(minBuild),
        notice: notice.trim() || null,
        // End of that day in Pakistan.
        notice_until: until ? `${until}T23:59:59+05:00` : null,
      });
      setSaved(true);
      await reload();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <Loading />;
  return (
    <>
      <PageHeader title="App updates & notice" subtitle="For every Hisabix shop. Phones pick changes up at their next licence check." />
      <ErrorBox>{error ?? saveError}</ErrorBox>
      {saved && <p className="text-sm text-green-700 mb-3">Saved.</p>}
      <Card title="Minimum app version" className="mb-6">
        <Field label="Minimum app build for all shops" hint="Phones on an older build stop new bills and are asked to update. v16 = build 7. A shop's own minimum, if higher, wins. Empty = none.">
          <Input type="number" min={1} value={minBuild} disabled={!isOwner || busy} onChange={(e) => setMinBuild(e.target.value)} placeholder="None" />
        </Field>
        <p className="text-xs text-slate-500 mt-2">Builds older than v16 do not report their version and are never stopped by this.</p>
      </Card>
      <Card title="Notice in the app" className="mb-6">
        <Field label="Message (Roman Urdu works best)" hint="Shown as a bar at the top of the app. Empty = no notice.">
          <Textarea rows={2} maxLength={300} value={notice} disabled={!isOwner || busy} onChange={(e) => setNotice(e.target.value)} placeholder="Kal raat 11 se 12 baje tak maintenance hogi." />
        </Field>
        <div className="mt-3 max-w-xs">
          <Field label="Show until (optional)">
            <Input type="date" value={until} disabled={!isOwner || busy} onChange={(e) => setUntil(e.target.value)} />
          </Field>
        </div>
      </Card>
      {isOwner && <Button disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</Button>}
      {data && <p className="text-xs text-slate-400 mt-3">Last changed {fmtDateTime(data.updated_at)}</p>}
    </>
  );
}
