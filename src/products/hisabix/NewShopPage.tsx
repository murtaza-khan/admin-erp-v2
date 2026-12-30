import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/Layout';
import { Button, Card, ErrorBox, Field, Input, SecretBox, Select } from '@/components/ui';
import { fmtDate } from '@/lib/format';
import { useAuth } from '@/auth/AuthProvider';
import { erp } from '@/products/erp/api';
import { BUSINESS_TYPES, hisabix, type BusinessType, type CreateShopResult } from './api';

export function NewShopPage() {
  // Opened from an ERP workspace whose plan includes Hisabix: ?name=…&erpWorkspaceId=…
  const [params] = useSearchParams();
  const erpWorkspaceId = params.get('erpWorkspaceId');
  const [f, setF] = useState({
    name: params.get('name') ?? '', phone: '', address: '', business_type: 'general' as BusinessType, business_note: '',
    owner_username: '', owner_name: '', owner_email: '', owner_password: '', code: '', code_prefix: 'SHL',
    months: 1, max_devices: 2, salesman_can_edit_rate: true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<CreateShopResult | null>(null);
  // For a shop made for an ERP workspace: did the ERP's state reach it?
  const [erpSync, setErpSync] = useState<string | null>(null);
  const { erp: erpSession } = useAuth();
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await hisabix.createShop({
          ...f,
          code: f.code.trim() || undefined,
          owner_password: f.owner_password || undefined,
          owner_username: f.owner_username.trim().toLowerCase(),
          owner_email: f.owner_email.trim() || undefined,
          phone: f.phone || undefined,
          address: f.address || undefined,
          business_note: f.business_note || undefined,
          erp_workspace_id: erpWorkspaceId ?? undefined,
        });
      setDone(created);
      // The shop now follows the workspace, but only once the ERP sends its
      // state; until then it runs on the licence chosen above.
      if (erpWorkspaceId) {
        if (!erpSession) {
          setErpSync('Sign in to the ERP and press "Sync now" on the workspace, so this shop follows its plan.');
        } else {
          try {
            const status = await erp.syncHisabix(erpWorkspaceId);
            setErpSync(
              status.state === 'ok'
                ? status.blockReason
                  ? `Linked. The ERP says this shop is blocked: ${status.blockReason}`
                  : 'Linked. The shop now follows the ERP workspace\'s plan and licence.'
                : status.state === 'not_configured'
                  ? 'Linked, but the ERP API has no Hisabix sync settings, so the shop keeps its own licence for now.'
                  : `Linked, but sending the ERP state failed: ${status.lastError ?? 'unknown error'}. Press "Sync now" on the workspace.`,
            );
          } catch (err) {
            setErpSync(`Linked, but sending the ERP state failed: ${err instanceof Error ? err.message : 'error'}. Press "Sync now" on the workspace.`);
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <>
        <PageHeader title="Shop created" />
        <Card className="max-w-xl">
          <div className="space-y-4">
            <dl className="grid grid-cols-[140px_1fr] gap-y-2 text-sm">
              <dt className="text-slate-500">Shop code</dt><dd className="font-mono font-semibold">{done.code}</dd>
              <dt className="text-slate-500">Username</dt><dd className="font-mono font-semibold">{done.owner_username ?? done.owner_email}</dd>
              <dt className="text-slate-500">Licence until</dt><dd>{fmtDate(done.expires_at)}</dd>
            </dl>
            <SecretBox label="Owner password" value={done.owner_password} />
            {erpSync && <p className="text-sm rounded-lg bg-blue-50 border border-blue-200 text-blue-900 p-3">{erpSync}</p>}
            <div className="flex gap-2">
              <Link to={`/hisabix/shops/${done.shop_id}`}><Button>Open shop</Button></Link>
              <Link to="/hisabix/shops"><Button variant="secondary">All shops</Button></Link>
            </div>
          </div>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title="New Hisabix shop" subtitle="Creates the shop, its owner login and the licence in one step" />
      {erpWorkspaceId && (
        <p className="mb-4 max-w-5xl text-sm text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
          For ERP workspace <Link className="underline" to={`/erp/workspaces/${erpWorkspaceId}`}>{params.get('name') ?? erpWorkspaceId}</Link>, whose plan includes Hisabix.
          The shop is not linked to the workspace automatically yet; its licence is managed here on the Hisabix side.
        </p>
      )}
      <form onSubmit={submit} className="grid lg:grid-cols-2 gap-6 max-w-5xl">
        <Card title="Shop">
          <div className="space-y-4">
            <Field label="Shop name *"><Input required value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Phone"><Input value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="03xx-xxxxxxx" /></Field>
              <Field label="Type">
                <Select value={f.business_type} onChange={(e) => set('business_type', e.target.value as BusinessType)}>
                  {Object.entries(BUSINESS_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Address"><Input value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
            <Field label="What they sell (helps voice)" hint="Optional, max 200 characters">
              <Input maxLength={200} value={f.business_note} onChange={(e) => set('business_note', e.target.value)} placeholder="e.g. ladies cosmetics, imported perfume" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Shop code" hint="Permanent, printed on bills. Empty = next free code">
                <Input value={f.code} maxLength={10} onChange={(e) => set('code', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="auto" />
              </Field>
              <Field label="Auto code prefix" hint="SHL → SHL002">
                <Input value={f.code_prefix} maxLength={4} disabled={!!f.code} onChange={(e) => set('code_prefix', e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
              </Field>
            </div>
          </div>
        </Card>
        <div className="space-y-6">
          <Card title="Owner login">
            <div className="space-y-4">
              <Field label="Owner name *"><Input required value={f.owner_name} onChange={(e) => set('owner_name', e.target.value)} /></Field>
              <Field label="Username *" hint="App mein login isi se hoga. 3-30 chhote harf, number, . _ - (sab shops mein alag)">
                <Input required pattern="[a-z0-9][a-z0-9._\-]{2,29}" autoCapitalize="none" autoComplete="off" value={f.owner_username}
                  onChange={(e) => set('owner_username', e.target.value.toLowerCase().replace(/\s/g, ''))} />
              </Field>
              <Field label="Email (optional)" hint="Zaroori nahi: login username se hota hai">
                <Input type="email" value={f.owner_email} onChange={(e) => set('owner_email', e.target.value)} />
              </Field>
              <Field label="Password" hint="Empty = a strong password is generated and shown once">
                <Input type="text" minLength={8} value={f.owner_password} onChange={(e) => set('owner_password', e.target.value)} autoComplete="off" />
              </Field>
            </div>
          </Card>
          <Card title="Licence">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Length">
                  <Select value={f.months} onChange={(e) => set('months', Number(e.target.value))}>
                    {[1, 2, 3, 6, 12].map((m) => <option key={m} value={m}>{m} month{m > 1 ? 's' : ''}</option>)}
                  </Select>
                </Field>
                <Field label="Devices allowed">
                  <Input type="number" min={1} max={50} value={f.max_devices} onChange={(e) => set('max_devices', Number(e.target.value))} />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={f.salesman_can_edit_rate} onChange={(e) => set('salesman_can_edit_rate', e.target.checked)} />
                Salesman can change rates on a bill
              </label>
            </div>
          </Card>
          <ErrorBox>{error}</ErrorBox>
          <Button type="submit" disabled={busy} className="w-full">{busy ? 'Creating…' : 'Create shop'}</Button>
        </div>
      </form>
    </>
  );
}
