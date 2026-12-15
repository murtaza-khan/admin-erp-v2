import { PageHeader } from '@/components/Layout';
import { Card } from '@/components/ui';

/**
 * Placeholder until ERP-Ecom has its operator API (see README "Roadmap").
 * Planned: workspaces, subscriptions/plans (incl. the `hisabix` feature), suspend, usage.
 */
export function ErpPage() {
  const url = import.meta.env.VITE_ERP_API_URL as string | undefined;
  return (
    <>
      <PageHeader title="ERP-Ecom workspaces" subtitle="Subscriptions and plans across ERP customers" />
      <Card>
        <div className="space-y-3 text-sm text-slate-600 max-w-2xl">
          <p><b>Not connected yet.</b> {url ? `API: ${url}` : 'VITE_ERP_API_URL is empty.'}</p>
          <p>This page needs the ERP backend's operator endpoints, which don't exist yet (ERP roles today only work inside one workspace). Planned:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>List workspaces with plan, status and usage against limits</li>
            <li>Change plan / billing interval, extend trial, suspend</li>
            <li>Plans that include Hisabix: link a workspace to its Hisabix shops, and the licence follows the subscription</li>
          </ul>
        </div>
      </Card>
    </>
  );
}
