import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Badge, Button, ErrorBox, Loading, Select, Stat, type Tone } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { fmtDate } from '@/lib/format';
import { erp, money } from './api';
import { Pager, useErpOperator } from './common';
import type { OperatorInvoice } from './types';

export function invoiceBadge(i: Pick<OperatorInvoice, 'status' | 'overdue' | 'paidMinor'>): { label: string; tone: Tone } {
  if (i.status === 'paid') return { label: 'Paid', tone: 'green' };
  if (i.status === 'void') return { label: 'Void', tone: 'slate' };
  if (i.overdue) return { label: 'Overdue', tone: 'red' };
  return i.paidMinor > 0 ? { label: 'Part paid', tone: 'orange' } : { label: 'Open', tone: 'blue' };
}

/** Invoices the platform raised, newest first. Also used on a workspace's page. */
export function InvoiceTable({ items, showWorkspace = true }: { items: OperatorInvoice[]; showWorkspace?: boolean }) {
  const nav = useNavigate();
  const heads = ['Invoice', ...(showWorkspace ? ['Workspace'] : []), 'Issued', 'Due', 'Total', 'Still due', 'Status'];
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-slate-500 text-left">
          <tr>{heads.map((h) => <th key={h} className="px-4 py-3 font-medium whitespace-nowrap">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((i) => {
            const badge = invoiceBadge(i);
            return (
              <tr key={i.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => nav(`/erp/billing/${i.id}`)}>
                <td className="px-4 py-3 font-medium whitespace-nowrap">
                  <Link to={`/erp/billing/${i.id}`} className="hover:underline" onClick={(e) => e.stopPropagation()}>{i.number}</Link>
                </td>
                {showWorkspace && <td className="px-4 py-3">{i.workspaceName ?? i.workspaceId}</td>}
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{fmtDate(i.issuedAt)}</td>
                <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{fmtDate(i.dueAt)}</td>
                <td className="px-4 py-3 whitespace-nowrap">{money(i.totalMinor, i.currency)}</td>
                <td className="px-4 py-3 whitespace-nowrap font-medium">{i.status === 'open' ? money(i.balanceMinor, i.currency) : '—'}</td>
                <td className="px-4 py-3"><Badge tone={badge.tone}>{badge.label}</Badge></td>
              </tr>
            );
          })}
          {items.length === 0 && (
            <tr><td colSpan={heads.length} className="px-4 py-10 text-center text-slate-500">No invoices.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

type Filter = '' | 'open' | 'overdue' | 'paid' | 'void';

export function BillingPage() {
  const { isOwner } = useErpOperator();
  const nav = useNavigate();
  const [filter, setFilter] = useState<Filter>('');
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [filter]);

  const { data, error, loading, reload } = useAsync(
    () =>
      erp.listInvoices({
        status: filter === 'overdue' || filter === '' ? undefined : filter,
        overdue: filter === 'overdue' || undefined,
        page,
        limit: 25,
      }),
    [filter, page],
  );
  const outstanding = useAsync(() => erp.listInvoices({ status: 'open', limit: 1 }), []);
  const overdue = useAsync(() => erp.listInvoices({ overdue: true, limit: 1 }), []);

  return (
    <>
      <PageHeader
        title="Billing"
        subtitle="Invoices to workspaces, and the payments recorded against them"
        actions={
          <>
            <Button variant="secondary" onClick={() => { void reload(); void outstanding.reload(); void overdue.reload(); }} disabled={loading}>
              <RefreshCw size={16} /> Refresh
            </Button>
            {isOwner && <Button onClick={() => nav('/erp/billing/new')}><Plus size={16} /> New invoice</Button>}
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <Stat label="Outstanding" value={outstanding.data ? money(outstanding.data.outstandingMinor) : '…'} />
        <Stat label="Open invoices" value={outstanding.data?.meta.total ?? '…'} />
        <Stat label="Overdue" value={overdue.data?.meta.total ?? '…'} tone={overdue.data?.meta.total ? 'red' : undefined} />
      </div>
      <div className="flex flex-wrap gap-3 mb-4">
        <Select className="max-w-44" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
          <option value="">All invoices</option>
          <option value="open">Open</option>
          <option value="overdue">Overdue</option>
          <option value="paid">Paid</option>
          <option value="void">Void</option>
        </Select>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {loading && !data ? (
        <Loading />
      ) : (
        <>
          <InvoiceTable items={data?.items ?? []} />
          {data && <Pager page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} onPage={setPage} />}
        </>
      )}
    </>
  );
}
