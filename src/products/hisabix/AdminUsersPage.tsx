import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, SecretBox, Select } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { ago, fmtDate } from '@/lib/format';
import { hisabix } from './api';

/** Who can log in to the Hisabix side of this panel. Owner: everything.
 *  Support: reads every shop (bills, khata, reports; each look is in the audit
 *  log) and can remove / restore devices, but cannot change licences,
 *  passwords or settings. */
export function AdminUsersPage() {
  const { data, error, loading, reload } = useAsync(() => hisabix.listOperators(), []);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function change(userId: string, patch: { role?: 'owner' | 'support'; is_active?: boolean }) {
    setBusy(true);
    setActionError(null);
    try {
      await hisabix.setOperator(userId, patch);
      await reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Admin users (Hisabix)"
        subtitle="Who can log in to the Hisabix side of this panel"
        actions={<Button onClick={() => setAdding(true)}><UserPlus size={16} /> Add admin user</Button>}
      />
      <div className="mb-4"><ErrorBox>{actionError ?? error}</ErrorBox></div>
      <Card>
        <p className="text-sm text-slate-600 mb-4">
          <b>Owner</b>: everything. <b>Support</b>: can see every shop (bills, khata, items, reports, voice) and remove / restore devices,
          but cannot change licences, passwords, logins or settings. Every look at a shop's bills, khata, voice or reports is written to the Audit log.
        </p>
        {loading && !data ? <Loading /> : data && (
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr><th className="pb-2 font-medium">Name</th><th className="pb-2 font-medium">Email</th><th className="pb-2 font-medium">Role</th>
                <th className="pb-2 font-medium">Last login</th><th className="pb-2 font-medium">Added</th><th className="pb-2 font-medium">Status</th><th /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((o) => (
                <tr key={o.user_id}>
                  <td className="py-2 font-medium">{o.full_name}{o.is_me && <span className="text-xs text-slate-400 font-normal"> (you)</span>}</td>
                  <td className="py-2 text-slate-600">{o.email ?? '—'}</td>
                  <td className="py-2">
                    {o.is_me ? <Badge tone="blue">{o.role}</Badge> : (
                      <Select className="w-32" value={o.role} disabled={busy} onChange={(e) => change(o.user_id, { role: e.target.value as 'owner' | 'support' })}>
                        <option value="owner">Owner</option>
                        <option value="support">Support</option>
                      </Select>
                    )}
                  </td>
                  <td className="py-2 text-slate-600">{ago(o.last_sign_in_at)}</td>
                  <td className="py-2 text-slate-600">{fmtDate(o.created_at)}</td>
                  <td className="py-2">{o.is_active ? <Badge tone="green">Active</Badge> : <Badge tone="slate">Switched off</Badge>}</td>
                  <td className="py-2 text-right">
                    {!o.is_me && (
                      <Button variant="ghost" disabled={busy} onClick={() => change(o.user_id, { is_active: !o.is_active })}>
                        {o.is_active ? 'Switch off' : 'Switch on'}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {adding && <AddDialog onClose={() => setAdding(false)} onAdded={reload} />}
    </>
  );
}

function AddDialog({ onClose, onAdded }: { onClose: () => void; onAdded: () => Promise<void> | void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'owner' | 'support'>('support');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);

  async function add() {
    setBusy(true);
    setError(null);
    try {
      setCreated(await hisabix.addOperator({ email: email.trim(), full_name: name.trim(), role }));
      await onAdded();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Add admin user" onClose={onClose}>
      {created ? (
        <>
          <p className="text-sm text-slate-600">Login made for <b>{created.email}</b>. Give them this password; it is shown only once.</p>
          <SecretBox label="Password" value={created.password} />
          <div className="flex justify-end"><Button onClick={onClose}>Done</Button></div>
        </>
      ) : (
        <>
          <ErrorBox>{error}</ErrorBox>
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} /></Field>
          <Field label="Email (used to log in)"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} /></Field>
          <Field label="Role">
            <Select value={role} onChange={(e) => setRole(e.target.value as 'owner' | 'support')}>
              <option value="support">Support (read, devices)</option>
              <option value="owner">Owner (everything)</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button disabled={busy || !name.trim() || !email.trim()} onClick={add}>{busy ? 'Adding…' : 'Add'}</Button>
          </div>
        </>
      )}
    </Modal>
  );
}
