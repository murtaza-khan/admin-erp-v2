import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/Layout';
import { Badge, Card, ErrorBox, Loading, type Tone } from '@/components/ui';
import { useAsync } from '@/lib/useAsync';
import { fmtDateTime } from '@/lib/format';
import { erp } from './api';
import { Pager } from './common';

function tone(action: string): Tone {
  if (/suspend|disable|reject|revoke/.test(action) && !/unsuspend/.test(action)) return 'red';
  if (/create|approve|unsuspend|enable/.test(action)) return 'green';
  if (/password/.test(action)) return 'orange';
  if (/plan|licence|subscription/.test(action)) return 'blue';
  return 'slate';
}

const label = (action: string) => action.replace(/[._]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export function ErpAuditPage() {
  const [params, setParams] = useSearchParams();
  const workspaceId = params.get('workspaceId') ?? undefined;
  const [page, setPage] = useState(1);
  const { data, error, loading } = useAsync(() => erp.audit({ workspaceId, page, limit: 50 }), [workspaceId, page]);

  return (
    <>
      <PageHeader title="ERP audit log" subtitle="Every change an operator made to ERP workspaces, plans and operators" />
      {workspaceId && (
        <p className="text-sm text-slate-600 mb-3">
          Filtered to one workspace. <button className="underline cursor-pointer" onClick={() => { setParams({}); setPage(1); }}>Show all</button>
        </p>
      )}
      <ErrorBox>{error}</ErrorBox>
      {loading && !data ? (
        <Loading />
      ) : (
        <Card>
          {data && data.items.length === 0 ? (
            <p className="text-sm text-slate-500">No changes yet.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                {(data?.items ?? []).map((e) => (
                  <tr key={e.id}>
                    <td className="py-2 pr-4 text-slate-500 whitespace-nowrap align-top">{fmtDateTime(e.at)}</td>
                    <td className="py-2 pr-4 align-top"><Badge tone={tone(e.action)}>{label(e.action)}</Badge></td>
                    <td className="py-2 pr-4 align-top whitespace-nowrap">
                      {e.workspaceId ? (
                        <Link className="hover:underline" to={`/erp/workspaces/${e.workspaceId}`}>{e.workspaceName ?? e.workspaceId}</Link>
                      ) : '—'}
                    </td>
                    <td className="py-2 pr-4 text-slate-600 align-top w-full">
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                        {Object.entries(e.details).map(([k, v]) => (
                          <span key={k} className="break-all"><span className="text-slate-400">{k}:</span> {v}</span>
                        ))}
                      </div>
                    </td>
                    <td className="py-2 text-slate-500 text-right whitespace-nowrap align-top">by {e.operatorEmail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {data && <Pager page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} onPage={setPage} />}
        </Card>
      )}
    </>
  );
}
