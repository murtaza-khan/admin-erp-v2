import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, BarChart3, BookUser, CalendarPlus, Mic, Package, CheckCircle2, Download, KeyRound, Pencil, ReceiptText, Smartphone } from 'lucide-react';
import { DailyBars } from '@/components/DailyBars';
import { NotesCard } from '@/components/NotesCard';
import { downloadCsv } from '@/lib/csv';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, SecretBox, Select, Textarea } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { useAsync } from '@/lib/useAsync';
import { ago, daysLeft, fmtDate, toDateInput } from '@/lib/format';
import { BUSINESS_TYPES, erpManaged, hisabix, licenceState, type BusinessType, type Shop } from './api';
import { AuditList } from '@/pages/AuditPage';
import { SyncCheckCard } from './SyncCheckCard';

type Dialog =
  | { kind: 'block' }
  | { kind: 'licence' }
  | { kind: 'edit' }
  | { kind: 'password'; userId: string; name: string; password?: string }
  | { kind: 'username'; userId: string; name: string; username: string; email: string; oldUsername: string; oldEmail: string }
  | null;

export function ShopDetailPage() {
  const { id = '' } = useParams();
  const { operator } = useAuth();
  const isOwner = operator?.role === 'owner';
  const { data, error, loading, reload } = useAsync(() => hisabix.getShop(id), [id]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  /** Run a change, then reload; errors show at the top. */
  async function act(fn: () => Promise<unknown>, close = true) {
    setBusy(true);
    setActionError(null);
    try {
      await fn();
      if (close) setDialog(null);
      await reload();
      return true;
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed');
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox>{error ?? 'Not found'}</ErrorBox>;
  const { shop, users, devices, voice, history, stats, notes, tags } = data;
  const st = licenceState(shop);
  const d = daysLeft(shop.licence_expires_at);
  const activeDevices = devices.filter((x) => x.is_active).length;

  return (
    <>
      <Link to="/hisabix/shops" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 mb-3">
        <ArrowLeft size={15} /> Shops
      </Link>
      <PageHeader
        title={shop.name}
        subtitle={`${shop.code} · ${BUSINESS_TYPES[shop.business_type] ?? shop.business_type}${shop.phone ? ` · ${shop.phone}` : ''}`}
        actions={<>
          <Link to={`/hisabix/shops/${shop.id}/bills`}><Button variant="secondary"><ReceiptText size={16} /> Bills</Button></Link>
          <Link to={`/hisabix/shops/${shop.id}/khata`}><Button variant="secondary"><BookUser size={16} /> Khata</Button></Link>
          <Link to={`/hisabix/shops/${shop.id}/reports`}><Button variant="secondary"><BarChart3 size={16} /> Reports</Button></Link>
          <Link to={`/hisabix/shops/${shop.id}/items`}><Button variant="secondary"><Package size={16} /> Items</Button></Link>
          <Link to={`/hisabix/shops/${shop.id}/voice`}><Button variant="secondary"><Mic size={16} /> Voice</Button></Link>
          {isOwner && (<>
          <Button variant="secondary" disabled={busy} onClick={() => act(async () => {
            const { rows, truncated } = await hisabix.exportBills(shop.id, 90);
            downloadCsv(`${shop.code}-bills-90-days.csv`,
              ['Bill no', 'Date', 'Status', 'Customer', 'Subtotal', 'Discount', 'Total', 'Previous balance', 'Voice'],
              rows.map((r) => [r.invoice_no, r.created_at, r.status, r.customer_name ?? '', r.subtotal, r.discount, r.total, r.previous_balance, r.voice_transcript ?? '']));
            if (truncated) throw new Error('Only the first 20,000 bills were exported.');
          }, false)}>
            <Download size={16} /> Bills CSV (90 days)
          </Button>
          {shop.status === 'blocked' ? (
            <Button disabled={busy} onClick={() => act(() => hisabix.setStatus(shop.id, 'active'))}>
              <CheckCircle2 size={16} /> Unblock
            </Button>
          ) : (
            <Button variant="danger" onClick={() => setDialog({ kind: 'block' })}>
              <Ban size={16} /> Block shop
            </Button>
          )}
          </>)}
        </>}
      />
      <div className="mb-4"><ErrorBox>{actionError}</ErrorBox></div>
      {shop.status === 'blocked' && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <b>Blocked.</b> The app stops new bills and voice at its next licence check (on opening the app, when online).
          {shop.blocked_reason && <> Reason shown to the shop: “{shop.blocked_reason}”.</>}
        </div>
      )}

      {shop.erp_workspace_id && (
        <div
          className={`mb-6 rounded-xl border p-4 text-sm ${
            erpManaged(shop) && shop.erp_block_reason
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-blue-200 bg-blue-50 text-blue-900'
          }`}
        >
          <b>Linked to an ERP workspace.</b>{' '}
          {erpManaged(shop) ? (
            <>
              The ERP decides this shop's licence:{' '}
              {shop.erp_block_reason ? (
                <>blocked — “{shop.erp_block_reason}”.</>
              ) : shop.erp_licence_expires_at ? (
                <>may bill until <b>{fmtDate(shop.erp_licence_expires_at)}</b> (plus 7 grace days).</>
              ) : (
                <>may bill, with no expiry.</>
              )}{' '}
              The shop's own licence date below is not used while it is linked. Last update from the ERP:{' '}
              {fmtDate(shop.erp_synced_at!)}.
            </>
          ) : (
            <>Waiting for the ERP to send this workspace's plan. Until it does, the shop's own licence below applies.</>
          )}{' '}
          <Link className="underline" to={`/erp/workspaces/${shop.erp_workspace_id}`}>Open the workspace</Link>
        </div>
      )}

      <div className="grid xl:grid-cols-3 gap-6">
        <Card
          title="Licence"
          actions={isOwner && <Button variant="ghost" onClick={() => setDialog({ kind: 'licence' })}><Pencil size={15} /> Edit</Button>}
        >
          <div className="flex items-center gap-3 mb-3">
            <Badge tone={st.tone}>{st.label}</Badge>
            <span className="text-sm text-slate-600">
              until <b>{fmtDate(shop.licence_expires_at)}</b> ({d >= 0 ? `${d} days left` : `${-d} days ago`})
            </span>
          </div>
          <div className="text-sm text-slate-600 mb-4">Devices: <b>{activeDevices} / {shop.max_devices}</b> in use</div>
          {isOwner && (
            <div className="flex flex-wrap gap-2">
              {[1, 3, 6, 12].map((m) => (
                <Button key={m} variant="secondary" disabled={busy} onClick={() => act(() => hisabix.extendLicence(shop.id, m))}>
                  <CalendarPlus size={15} /> +{m} mo
                </Button>
              ))}
            </div>
          )}
          <p className="text-xs text-slate-500 mt-3">Renewal adds to the current expiry, or to today if already expired. Shops get 7 grace days after expiry.</p>
        </Card>

        <Card title="Shop details" actions={isOwner && <Button variant="ghost" onClick={() => setDialog({ kind: 'edit' })}><Pencil size={15} /> Edit</Button>}>
          <dl className="grid grid-cols-[120px_1fr] gap-y-2 text-sm">
            <dt className="text-slate-500">Code</dt><dd className="font-mono">{shop.code}</dd>
            <dt className="text-slate-500">Phone</dt><dd>{shop.phone ?? '—'}</dd>
            <dt className="text-slate-500">Address</dt><dd>{shop.address ?? '—'}</dd>
            <dt className="text-slate-500">Sells</dt><dd>{shop.business_note ?? '—'}</dd>
            <dt className="text-slate-500">Salesman rates</dt><dd>{shop.salesman_can_edit_rate ? 'Can change' : 'Locked'}</dd>
            <dt className="text-slate-500">Created</dt><dd>{fmtDate(shop.created_at)}</dd>
          </dl>
        </Card>

        <Card title="Usage of the app (30 days)" className="xl:col-span-3">
          <div className="grid lg:grid-cols-3 gap-4 items-start">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-slate-500">Bills</dt><dd className="text-xl font-semibold">{stats.bills_30_days.toLocaleString('en-PK')}</dd></div>
              <div><dt className="text-slate-500">Sales</dt><dd className="text-xl font-semibold">Rs {Math.round(stats.sales_30_days).toLocaleString('en-PK')}</dd></div>
              <div><dt className="text-slate-500">By voice</dt><dd className="font-medium">{stats.voice_bills_30_days}</dd></div>
              <div><dt className="text-slate-500">Returns</dt><dd className="font-medium">{stats.returns_30_days}</dd></div>
              <div><dt className="text-slate-500">Khata (owed to shop)</dt><dd className="font-medium">Rs {Math.round(stats.khata_receivable).toLocaleString('en-PK')} · {stats.khata_customers} customers</dd></div>
              <div><dt className="text-slate-500">Items / customers</dt><dd className="font-medium">{stats.products} / {stats.customers}</dd></div>
              <div className="col-span-2"><dt className="text-slate-500">Last bill on the server</dt><dd className="font-medium">{stats.last_bill_at ? `${fmtDate(stats.last_bill_at)} (${ago(stats.last_bill_at)})` : 'None yet'} · {stats.bills_all_time} bills in all</dd></div>
            </dl>
            <DailyBars title="Bills per day" unit="bills" days={stats.trend.map((t) => ({ date: t.date, value: t.bills }))} />
            <DailyBars title="Sales per day (Rs)" unit="rupees" days={stats.trend.map((t) => ({ date: t.date, value: Math.round(t.sales) }))} />
          </div>
        </Card>

        <NotesCard
          className="xl:col-span-3"
          notes={notes.map((n) => ({ id: n.id, text: n.text, author: n.operator, at: n.at, canDelete: isOwner || n.operator === operator?.name }))}
          tags={tags}
          onAdd={async (text) => { await hisabix.addNote(shop.id, text); await reload(); }}
          onDelete={async (noteId) => { await hisabix.deleteNote(noteId); await reload(); }}
          onSetTags={async (t) => { await hisabix.setTags(shop.id, t); await reload(); }}
        />

        <Card title={`Voice usage · ${voice.total_30d} in 30 days`}>
          <VoiceChart perDay={voice.per_day} />
        </Card>

        <ShopSettingsCard shop={shop} isOwner={isOwner} onSaved={reload} />

        <Card title="Users" className="xl:col-span-3">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr><th className="pb-2 font-medium">Name</th><th className="pb-2 font-medium">Username</th><th className="pb-2 font-medium">Email</th><th className="pb-2 font-medium">Role</th><th className="pb-2 font-medium">Last login</th><th /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2">{u.full_name} {!u.is_active && <Badge tone="red">Disabled</Badge>}</td>
                  <td className="py-2 font-mono">
                    {u.username ?? <span className="text-amber-700 font-sans">Abhi nahi (email se login)</span>}
                  </td>
                  <td className="py-2 text-slate-600">{u.email}</td>
                  <td className="py-2 capitalize">{u.role}</td>
                  <td className="py-2 text-slate-600">{ago(u.last_sign_in_at)}</td>
                  <td className="py-2 text-right space-x-2 whitespace-nowrap">
                    {isOwner && (
                      <>
                        <Button variant="ghost" onClick={() => setDialog({
                          kind: 'username', userId: u.id, name: u.full_name,
                          username: u.username ?? '', email: u.email ?? '', oldUsername: u.username ?? '', oldEmail: u.email ?? '',
                        })}>
                          <Pencil size={15} /> Login edit
                        </Button>
                        <Button variant="ghost" onClick={() => setDialog({ kind: 'password', userId: u.id, name: u.full_name })}>
                          <KeyRound size={15} /> Reset password
                        </Button>
                        <Button variant="ghost" disabled={busy} onClick={() => act(() => hisabix.setUserActive(u.id, !u.is_active))}>
                          {u.is_active ? 'Disable' : 'Enable'}
                        </Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="Devices" className="xl:col-span-3">
          <p className="text-xs text-slate-500 mb-3">
            Removing a device frees its slot for a new phone/PC. The removed device is locked out. Device codes (D01, D02…) are never reused because they are printed in bill numbers.
          </p>
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr><th className="pb-2 font-medium">Code</th><th className="pb-2 font-medium">Device</th><th className="pb-2 font-medium">Activated</th><th className="pb-2 font-medium">Last seen</th><th className="pb-2 font-medium">App</th><th className="pb-2 font-medium">Status</th><th /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {devices.map((x) => (
                <tr key={x.id}>
                  <td className="py-2 font-mono">{x.code}</td>
                  <td className="py-2 flex items-center gap-2"><Smartphone size={15} className="text-slate-400" /> {x.device_name ?? '—'}</td>
                  <td className="py-2 text-slate-600">{fmtDate(x.activated_at)}</td>
                  <td className="py-2 text-slate-600">{ago(x.last_seen_at)}</td>
                  <td className="py-2 text-slate-600">
                    {x.app_build ? <>v{x.app_version} <span className="text-slate-400">({x.app_build})</span>{shop.min_app_build && x.app_build < shop.min_app_build && <> <Badge tone="orange">Update</Badge></>}</> : <span className="text-slate-400">older than v16</span>}
                  </td>
                  <td className="py-2">{x.is_active ? <Badge tone="green">Active</Badge> : <Badge tone="slate">Removed</Badge>}</td>
                  <td className="py-2 text-right">
                    <Button
                      variant="ghost"
                      disabled={busy || (!x.is_active && activeDevices >= shop.max_devices)}
                      title={!x.is_active && activeDevices >= shop.max_devices ? 'No free slot' : undefined}
                      onClick={() => act(() => hisabix.setDevice(x.id, !x.is_active))}
                    >
                      {x.is_active ? 'Remove' : 'Restore'}
                    </Button>
                  </td>
                </tr>
              ))}
              {devices.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-500">No device has logged in yet.</td></tr>}
            </tbody>
          </table>
        </Card>

        <SyncCheckCard shopId={shop.id} />

        <Card title="History" className="xl:col-span-3">
          <AuditList entries={history} showShop={false} />
        </Card>
      </div>

      {dialog?.kind === 'block' && <BlockDialog busy={busy} onClose={() => setDialog(null)} onBlock={(r) => act(() => hisabix.setStatus(shop.id, 'blocked', r))} />}
      {dialog?.kind === 'licence' && (
        <LicenceDialog shop={shop} busy={busy} onClose={() => setDialog(null)} onSave={(p) => act(() => hisabix.setLicence(shop.id, p))} />
      )}
      {dialog?.kind === 'edit' && <EditDialog shop={shop} busy={busy} onClose={() => setDialog(null)} onSave={(p) => act(() => hisabix.updateShop(shop.id, p))} />}
      {dialog?.kind === 'username' && (
        <Modal title={`Login edit · ${dialog.name}`} onClose={() => setDialog(null)}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              act(async () => {
                if (dialog.username !== dialog.oldUsername) await hisabix.setUsername(dialog.userId, dialog.username);
                if (dialog.email.trim() && dialog.email.trim().toLowerCase() !== dialog.oldEmail.toLowerCase()) {
                  await hisabix.setEmail(dialog.userId, dialog.email);
                }
              });
            }}
          >
            <Field label="Username" hint="App mein isi se login hoga. 3-30 chhote harf, number, . _ - (sab shops mein alag). Khali = sirf email se login.">
              <Input
                autoFocus
                pattern="[a-z0-9][a-z0-9._\-]{2,29}"
                autoCapitalize="none"
                autoComplete="off"
                value={dialog.username}
                onChange={(e) => setDialog({ ...dialog, username: e.target.value.toLowerCase().replace(/\s/g, '') })}
              />
            </Field>
            <Field label="Email" hint="Account ki email. Login username se hota hai; email se bhi ho sakta hai.">
              <Input type="email" required value={dialog.email} onChange={(e) => setDialog({ ...dialog, email: e.target.value })} />
            </Field>
            <ErrorBox>{actionError}</ErrorBox>
            <Button type="submit" disabled={busy}>Save</Button>
          </form>
        </Modal>
      )}
      {dialog?.kind === 'password' && (
        <Modal title={`Reset password · ${dialog.name}`} onClose={() => setDialog(null)}>
          {dialog.password ? (
            <SecretBox label="New password" value={dialog.password} />
          ) : (
            <>
              <p className="text-sm text-slate-600">A new password is generated. The old one stops working immediately; devices already logged in stay logged in.</p>
              <ErrorBox>{actionError}</ErrorBox>
              <Button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setActionError(null);
                  try {
                    const r = await hisabix.resetPassword(dialog.userId);
                    setDialog({ ...dialog, password: r.password });
                  } catch (e) {
                    setActionError(e instanceof Error ? e.message : 'Failed');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Generate new password
              </Button>
            </>
          )}
        </Modal>
      )}
    </>
  );
}

function VoiceChart({ perDay }: { perDay: Record<string, number> }) {
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.now() + 5 * 3_600_000 - (29 - i) * 86_400_000).toISOString().slice(0, 10);
    return { d, n: perDay[d] ?? 0 };
  });
  const max = Math.max(1, ...days.map((x) => x.n));
  return (
    <div>
      <div className="flex items-end gap-[3px] h-28">
        {days.map((x) => (
          <div key={x.d} title={`${x.d}: ${x.n}`} className="flex-1 bg-brand/80 rounded-t" style={{ height: `${(x.n / max) * 100}%`, minHeight: x.n ? 3 : 1, opacity: x.n ? 1 : 0.25 }} />
        ))}
      </div>
      <div className="flex justify-between text-xs text-slate-400 mt-1"><span>30 days ago</span><span>today</span></div>
    </div>
  );
}

function BlockDialog({ busy, onClose, onBlock }: { busy: boolean; onClose: () => void; onBlock: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  return (
    <Modal title="Block shop" onClose={onClose}>
      <p className="text-sm text-slate-600">The shop's app stops new bills and voice at its next licence check. Old bills stay readable. You can unblock any time.</p>
      <Field label="Reason (shown in the app)" hint="e.g. Payment pending">
        <Textarea rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" disabled={busy} onClick={() => onBlock(reason.trim())}>Block</Button>
      </div>
    </Modal>
  );
}

function LicenceDialog({ shop, busy, onClose, onSave }: {
  shop: Shop; busy: boolean; onClose: () => void; onSave: (p: { expires_at: string; max_devices: number; note?: string }) => void;
}) {
  const [date, setDate] = useState(toDateInput(shop.licence_expires_at));
  const [max, setMax] = useState(shop.max_devices);
  const [note, setNote] = useState('');
  return (
    <Modal title="Edit licence" onClose={onClose}>
      <Field label="Valid until"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Devices allowed" hint="Lowering it does not log out devices already in use; remove them below if needed.">
        <Input type="number" min={1} max={50} value={max} onChange={(e) => setMax(Number(e.target.value))} />
      </Field>
      <Field label="Note (audit log)" hint="e.g. Paid 3 months cash, receipt #12">
        <Input value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button
          disabled={busy || !date}
          // end of the chosen day, Pakistan time
          onClick={() => onSave({ expires_at: new Date(`${date}T23:59:59+05:00`).toISOString(), max_devices: max, note: note.trim() || undefined })}
        >
          Save
        </Button>
      </div>
    </Modal>
  );
}

function EditDialog({ shop, busy, onClose, onSave }: {
  shop: Shop; busy: boolean; onClose: () => void;
  onSave: (p: { name: string; phone: string | null; address: string | null; business_type: BusinessType; business_note: string | null; salesman_can_edit_rate: boolean }) => void;
}) {
  const [f, setF] = useState({
    name: shop.name, phone: shop.phone ?? '', address: shop.address ?? '', business_type: shop.business_type,
    business_note: shop.business_note ?? '', salesman_can_edit_rate: shop.salesman_can_edit_rate,
  });
  return (
    <Modal title="Edit shop" onClose={onClose}>
      <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="Phone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
      <Field label="Address"><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
      <Field label="Type">
        <Select value={f.business_type} onChange={(e) => setF({ ...f, business_type: e.target.value as BusinessType })}>
          {Object.entries(BUSINESS_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </Field>
      <Field label="What they sell"><Input maxLength={200} value={f.business_note} onChange={(e) => setF({ ...f, business_note: e.target.value })} /></Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.salesman_can_edit_rate} onChange={(e) => setF({ ...f, salesman_can_edit_rate: e.target.checked })} />
        Salesman can change rates
      </label>
      <p className="text-xs text-slate-500">The shop code is permanent and can&apos;t be changed.</p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button
          disabled={busy || !f.name.trim()}
          onClick={() =>
            onSave({
              name: f.name.trim(), phone: f.phone.trim() || null, address: f.address.trim() || null,
              business_type: f.business_type, business_note: f.business_note.trim() || null, salesman_can_edit_rate: f.salesman_can_edit_rate,
            })
          }
        >
          Save
        </Button>
      </div>
    </Modal>
  );
}

/** Settings sent to every phone of the shop at its next licence check (app open, or every few hours online). */
function ShopSettingsCard({ shop, isOwner, onSaved }: { shop: Shop; isOwner: boolean; onSaved: () => Promise<void> | void }) {
  const a = shop.admin_settings ?? {};
  const [rate, setRate] = useState<'phone' | 'yes' | 'no'>(a.rate_autofill === undefined ? 'phone' : a.rate_autofill ? 'yes' : 'no');
  const [units, setUnits] = useState(a.custom_units ?? '');
  const [printers, setPrinters] = useState<'phone' | 'thermal' | 'laser' | 'both'>(a.printers ?? 'phone');
  const [salesman, setSalesman] = useState(shop.salesman_can_edit_rate);
  const [limit, setLimit] = useState(shop.voice_daily_limit == null ? '' : String(shop.voice_daily_limit));
  const [model, setModel] = useState(shop.voice_model ?? 'standard');
  const [minBuild, setMinBuild] = useState(shop.min_app_build == null ? '' : String(shop.min_app_build));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save() {
    setBusy(true); setError(null); setSaved(false);
    try {
      await hisabix.updateSettings(shop.id, {
        rate_autofill: rate === 'phone' ? null : rate === 'yes',
        custom_units: units.trim() || null,
        printers: printers === 'phone' ? null : printers,
        salesman_can_edit_rate: salesman,
        voice_daily_limit: limit.trim() === '' ? null : Number(limit),
        voice_model: model,
        min_app_build: minBuild.trim() === '' ? null : Number(minBuild),
      });
      setSaved(true);
      await onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  const ro = !isOwner || busy;
  return (
    <Card title="Shop settings (sent to every phone)" className="xl:col-span-3"
          actions={isOwner && <Button disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</Button>}>
      <ErrorBox>{error}</ErrorBox>
      {saved && <p className="text-sm text-green-700 mb-3">Saved. Phones pick it up at their next licence check (when the app opens online).</p>}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        <Field label="Saved rate bharein" hint="Fill the item's saved rate when picked on a bill">
          <Select value={rate} disabled={ro} onChange={(e) => setRate(e.target.value as typeof rate)}>
            <option value="phone">Each phone decides</option>
            <option value="yes">Yes, on every phone</option>
            <option value="no">No, on every phone</option>
          </Select>
        </Field>
        <Field label="Printer type" hint="The app shows only this type; the shop picks A4 / A5 and the printer">
          <Select value={printers} disabled={ro} onChange={(e) => setPrinters(e.target.value as typeof printers)}>
            <option value="phone">Each device decides</option>
            <option value="thermal">Thermal only</option>
            <option value="laser">Laser / WiFi only (A4 / A5)</option>
            <option value="both">Both thermal and laser</option>
          </Select>
        </Field>
        <Field label="Salesman can change rates">
          <Select value={salesman ? 'yes' : 'no'} disabled={ro} onChange={(e) => setSalesman(e.target.value === 'yes')}>
            <option value="yes">Yes</option>
            <option value="no">No, saved rate only</option>
          </Select>
        </Field>
        <Field label="Extra units for the whole shop" hint="Comma separated, e.g. gaddi, card, peti">
          <Input value={units} disabled={ro} maxLength={300} onChange={(e) => setUnits(e.target.value)} placeholder="gaddi, card" />
        </Field>
        <Field label="Voice bills per day" hint="Empty = no limit. After the limit, bills are made by hand.">
          <Input type="number" min={0} max={10000} value={limit} disabled={ro} onChange={(e) => setLimit(e.target.value)} placeholder="No limit" />
        </Field>
        <Field label="Voice speech model" hint="Better: clearer on Urdu-Punjabi mix, about 3x the speech cost">
          <Select value={model} disabled={ro} onChange={(e) => setModel(e.target.value as 'standard' | 'better')}>
            <option value="standard">Standard (cheaper)</option>
            <option value="better">Better (costlier)</option>
          </Select>
        </Field>
        <Field label="Minimum app build" hint="Phones below it must update before new bills. v16 = build 7. Empty = none.">
          <Input type="number" min={1} value={minBuild} disabled={ro} onChange={(e) => setMinBuild(e.target.value)} placeholder="None" />
        </Field>
      </div>
    </Card>
  );
}
