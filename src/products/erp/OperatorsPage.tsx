import { useState } from 'react';
import { Plus } from 'lucide-react';
import { OwnerOnly } from '@/auth/RequireProduct';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, ErrorBox, Field, Input, Loading, Modal, SecretBox, Select } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { ago, fmtDate } from '@/lib/format';
import { erp } from './api';
import { useAction, useErpOperator } from './common';
import type { CreateOperatorResult, OperatorRole } from './types';

export function OperatorsPage() {
  const { isOwner, operator: me } = useErpOperator();
  const { data, error, loading, reload } = useAsync(() => (isOwner ? erp.listOperators() : Promise.resolve([])), [isOwner]);
  const action = useAction(reload);
  const [creating, setCreating] = useState(false);

  return (
    <OwnerOnly isOwner={isOwner}>
      <PageHeader
        title="ERP operators"
        subtitle="People who can sign in to this panel for ERP. Separate from workspace users and from Hisabix operators."
        actions={<Button onClick={() => setCreating(true)}><Plus size={16} /> New operator</Button>}
      />
      <ErrorBox>{error ?? action.error}</ErrorBox>
      {loading && !data ? (
        <Loading />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto mt-2">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>{['Name', 'Email', 'Role', 'Status', 'Two-step', 'Last login', 'Created', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data ?? []).map((o) => {
                const self = o.id === me?.id;
                return (
                  <tr key={o.id}>
                    <td className="px-4 py-3 font-medium">{o.name}{self && <span className="text-slate-400 font-normal"> (you)</span>}</td>
                    <td className="px-4 py-3 text-slate-600">{o.email}</td>
                    <td className="px-4 py-3">
                      <Select
                        className="max-w-32"
                        value={o.role}
                        disabled={self || action.busy}
                        onChange={(e) => action.run(() => erp.updateOperator(o.id, { role: e.target.value as OperatorRole }))}
                      >
                        <option value="owner">owner</option>
                        <option value="support">support</option>
                      </Select>
                    </td>
                    <td className="px-4 py-3">{o.status === 'active' ? <Badge tone="green">Active</Badge> : <Badge tone="red">Disabled</Badge>}</td>
                    <td className="px-4 py-3">
                      {o.twoFactorEnabled ? <Badge tone="green">On</Badge> : <Badge tone="orange">Off</Badge>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{ago(o.lastLoginAt)}</td>
                    <td className="px-4 py-3 text-slate-600">{fmtDate(o.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      {!self && o.twoFactorEnabled && (
                        <Button
                          variant="ghost"
                          title="For an operator who lost their phone: turns two-step login off and signs them out"
                          disabled={action.busy}
                          onClick={() => action.run(() => erp.updateOperator(o.id, { resetTwoFactor: true }))}
                        >
                          Reset two-step
                        </Button>
                      )}
                      {!self && (
                        <Button
                          variant="ghost"
                          disabled={action.busy}
                          onClick={() => action.run(() => erp.updateOperator(o.id, { status: o.status === 'active' ? 'disabled' : 'active' }))}
                        >
                          {o.status === 'active' ? 'Disable' : 'Enable'}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 text-xs text-slate-500 space-y-1">
        <p><b>owner</b>: everything, including plans, suspension, new workspaces and operators.</p>
        <p><b>support</b>: can view everything and reset a member&apos;s password.</p>
        <p><b>Two-step</b>: each operator turns it on for themselves under Security. &ldquo;Reset two-step&rdquo; is for someone who lost their phone.</p>
      </div>
      {creating && <CreateOperatorDialog onClose={() => setCreating(false)} onCreated={reload} />}
    </OwnerOnly>
  );
}

function CreateOperatorDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [f, setF] = useState({ name: '', email: '', role: 'support' as OperatorRole, password: '' });
  const [done, setDone] = useState<CreateOperatorResult | null>(null);
  const action = useAction();
  return (
    <Modal title="New ERP operator" onClose={onClose}>
      {done ? (
        <>
          <p className="text-sm text-slate-600">{done.operator.name} ({done.operator.email}) can now sign in as {done.operator.role}.</p>
          {done.temporaryPassword && <SecretBox label="Password" value={done.temporaryPassword} />}
          <div className="flex justify-end"><Button onClick={onClose}>Done</Button></div>
        </>
      ) : (
        <>
          <Field label="Name *"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Email *"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Role">
            <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as OperatorRole })}>
              <option value="support">support</option>
              <option value="owner">owner</option>
            </Select>
          </Field>
          <Field label="Password" hint="At least 12 characters. Empty = a strong one is generated and shown once.">
            <Input type="text" autoComplete="off" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          </Field>
          <ErrorBox>{action.error}</ErrorBox>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button
              disabled={action.busy || !f.name.trim() || !f.email.trim() || (f.password.length > 0 && f.password.length < 12)}
              onClick={async () => {
                const r = await action.run(() =>
                  erp.createOperator({ name: f.name.trim(), email: f.email.trim(), role: f.role, password: f.password || undefined }),
                );
                if (r) {
                  setDone(r);
                  onCreated();
                }
              }}
            >
              Create
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
