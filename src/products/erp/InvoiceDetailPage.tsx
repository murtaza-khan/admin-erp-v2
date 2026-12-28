import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Ban, Mail, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, Select } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { fmtDate, fmtDateTime } from '@/lib/format';
import { erp, money, parseMoney, PAYMENT_METHODS } from './api';
import { invoiceBadge } from './BillingPage';
import { useAction, useErpOperator } from './common';
import type { InvoicePaymentMethod, OperatorInvoice } from './types';

const methodLabel = (m: InvoicePaymentMethod) => PAYMENT_METHODS.find((p) => p.value === m)?.label ?? m;

export function InvoiceDetailPage() {
  const { id = '' } = useParams();
  const { isOwner } = useErpOperator();
  const { data: inv, error, loading, reload } = useAsync(() => erp.getInvoice(id), [id]);
  const action = useAction(reload);
  const [paying, setPaying] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [sent, setSent] = useState(false);

  if (loading && !inv) return <Loading />;
  if (!inv) return <ErrorBox>{error ?? 'Invoice not found'}</ErrorBox>;
  const badge = invoiceBadge(inv);

  return (
    <>
      <PageHeader
        title={`Invoice ${inv.number}`}
        subtitle={inv.workspaceName ?? inv.workspaceId}
        actions={
          isOwner && inv.status !== 'void' ? (
            <>
              {inv.status === 'open' && (
                <Button onClick={() => setPaying(true)}><Wallet size={16} /> Record payment</Button>
              )}
              <Button
                variant="secondary"
                disabled={action.busy}
                onClick={async () => {
                  setSent(false);
                  if (await action.run(() => erp.sendInvoice(inv.id))) setSent(true);
                }}
              >
                <Mail size={16} /> {inv.emailedAt ? 'Email again' : 'Email to owner'}
              </Button>
              {inv.status === 'open' && inv.paidMinor === 0 && (
                <Button variant="ghost" onClick={() => setVoiding(true)}><Ban size={16} /> Void</Button>
              )}
            </>
          ) : undefined
        }
      />
      <ErrorBox>{error ?? action.error}</ErrorBox>
      {sent && <p className="text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2 mb-4">Emailed to the workspace owner.</p>}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Lines" className="lg:col-span-2">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-100">
              {inv.lines.map((l, i) => (
                <tr key={i}>
                  <td className="py-2">{l.description}</td>
                  <td className="py-2 text-right whitespace-nowrap">{money(l.amountMinor, inv.currency)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="py-2">Total</td>
                <td className="py-2 text-right">{money(inv.totalMinor, inv.currency)}</td>
              </tr>
              {inv.paidMinor > 0 && (
                <tr>
                  <td className="py-2 text-slate-600">Paid</td>
                  <td className="py-2 text-right text-slate-600">{money(inv.paidMinor, inv.currency)}</td>
                </tr>
              )}
              {inv.status === 'open' && (
                <tr className="font-semibold">
                  <td className="py-2">Still due</td>
                  <td className="py-2 text-right">{money(inv.balanceMinor, inv.currency)}</td>
                </tr>
              )}
            </tbody>
          </table>
          {inv.note && <p className="mt-4 text-sm text-slate-600 whitespace-pre-wrap">{inv.note}</p>}
        </Card>

        <Card title="Details" actions={<Badge tone={badge.tone}>{badge.label}</Badge>}>
          <dl className="text-sm space-y-2">
            <Row k="Workspace"><Link className="hover:underline" to={`/erp/workspaces/${inv.workspaceId}`}>{inv.workspaceName ?? inv.workspaceId}</Link></Row>
            <Row k="Issued">{fmtDate(inv.issuedAt)}</Row>
            <Row k="Due">{fmtDate(inv.dueAt)}</Row>
            {inv.periodStart && <Row k="Period">{fmtDate(inv.periodStart)} – {fmtDate(inv.periodEnd)}</Row>}
            {inv.paidAt && <Row k="Paid on">{fmtDate(inv.paidAt)}</Row>}
            {inv.voidedAt && <Row k="Voided">{fmtDate(inv.voidedAt)}{inv.voidReason ? ` — ${inv.voidReason}` : ''}</Row>}
            <Row k="Emailed">{inv.emailedAt ? fmtDateTime(inv.emailedAt) : 'Not yet'}</Row>
            <Row k="Created by">{inv.createdByEmail}</Row>
          </dl>
        </Card>
      </div>

      <Card title="Payments" className="mt-6">
        {inv.payments.length === 0 ? (
          <p className="text-sm text-slate-500">No payments recorded.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-slate-500 text-left">
              <tr>{['Received', 'Amount', 'Method', 'Reference', 'Recorded by'].map((h) => <th key={h} className="py-2 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inv.payments.map((p) => (
                <tr key={p.id}>
                  <td className="py-2">{fmtDate(p.receivedAt)}</td>
                  <td className="py-2">{money(p.amountMinor, inv.currency)}</td>
                  <td className="py-2">{methodLabel(p.method)}</td>
                  <td className="py-2 text-slate-600">{p.reference ?? '—'}{p.note ? ` · ${p.note}` : ''}</td>
                  <td className="py-2 text-slate-600">{p.recordedByEmail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {paying && <PaymentDialog invoice={inv} onClose={() => setPaying(false)} onDone={reload} />}
      {voiding && <VoidDialog invoice={inv} onClose={() => setVoiding(false)} onDone={reload} />}
    </>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-500">{k}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

function PaymentDialog({ invoice, onClose, onDone }: { invoice: OperatorInvoice; onClose: () => void; onDone: () => Promise<void> }) {
  const [amount, setAmount] = useState(String(invoice.balanceMinor / 100));
  const [method, setMethod] = useState<InvoicePaymentMethod>('bank_transfer');
  const [reference, setReference] = useState('');
  const [receivedOn, setReceivedOn] = useState(new Date().toISOString().slice(0, 10));
  const [extend, setExtend] = useState(0);
  const action = useAction(onDone);
  // One key per dialog: a double click records the payment once.
  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);
  const minor = parseMoney(amount);
  const valid = minor !== null && minor > 0 && minor <= invoice.balanceMinor;

  return (
    <Modal title={`Record payment — ${invoice.number}`} onClose={onClose}>
      <p className="text-sm text-slate-600">Still due: <b>{money(invoice.balanceMinor, invoice.currency)}</b></p>
      <Field label="Amount received (Rs)">
        <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Method">
          <Select value={method} onChange={(e) => setMethod(e.target.value as InvoicePaymentMethod)}>
            {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </Select>
        </Field>
        <Field label="Received on">
          <Input type="date" value={receivedOn} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setReceivedOn(e.target.value)} />
        </Field>
      </div>
      <Field label="Reference (optional)" hint="Bank or wallet transaction id, cheque number…">
        <Input value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} />
      </Field>
      <Field label="Also extend the licence">
        <Select value={extend} onChange={(e) => setExtend(Number(e.target.value))}>
          <option value={0}>No</option>
          {[1, 3, 6, 12].map((m) => <option key={m} value={m}>By {m} month{m > 1 ? 's' : ''}</option>)}
        </Select>
      </Field>
      <ErrorBox>{action.error}</ErrorBox>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button
          disabled={action.busy || !valid}
          onClick={async () => {
            const done = await action.run(() =>
              erp.recordPayment(invoice.id, {
                idempotencyKey,
                amountMinor: minor ?? 0,
                method,
                ...(reference.trim() ? { reference: reference.trim() } : {}),
                receivedAt: new Date(`${receivedOn}T12:00:00+05:00`).toISOString(),
                ...(extend ? { extendLicenceMonths: extend } : {}),
              }),
            );
            if (done) onClose();
          }}
        >
          {action.busy ? 'Saving…' : 'Record payment'}
        </Button>
      </div>
      <p className="text-xs text-slate-500">The owner gets an email receipt.</p>
    </Modal>
  );
}

function VoidDialog({ invoice, onClose, onDone }: { invoice: OperatorInvoice; onClose: () => void; onDone: () => Promise<void> }) {
  const [reason, setReason] = useState('');
  const action = useAction(onDone);
  return (
    <Modal title={`Void ${invoice.number}`} onClose={onClose}>
      <p className="text-sm text-slate-600">For an invoice raised by mistake. It stays on record as void and nothing is owed.</p>
      <Field label="Reason"><Input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
      <ErrorBox>{action.error}</ErrorBox>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button
          disabled={action.busy || !reason.trim()}
          onClick={async () => {
            if (await action.run(() => erp.voidInvoice(invoice.id, reason.trim()))) onClose();
          }}
        >
          Void invoice
        </Button>
      </div>
    </Modal>
  );
}
