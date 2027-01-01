import { NavLink, Outlet } from 'react-router-dom';
import { ArrowUpCircle, Boxes, Inbox, Gauge, History, KeyRound, LayoutDashboard, LogOut, Megaphone, Mic, PlusCircle, Receipt, ShieldCheck, UserCog, UserPlus } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { cx } from './ui';

type Product = 'hisabix' | 'erp';
interface NavItem { to: string; label: string; icon: typeof Boxes; end?: boolean; owner?: boolean }
const nav: { section: string | null; product?: Product; items: NavItem[] }[] = [
  { section: null, items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true }] },
  {
    section: 'Hisabix',
    product: 'hisabix',
    items: [
      { to: '/hisabix/shops', label: 'Shops', icon: Mic, end: true },
      { to: '/hisabix/shops/new', label: 'New shop', icon: PlusCircle, owner: true },
      { to: '/hisabix/app-settings', label: 'App updates & notice', icon: Megaphone },
      { to: '/audit', label: 'Audit log', icon: History },
      { to: '/hisabix/admin-users', label: 'Admin users', icon: UserCog, owner: true },
    ],
  },
  {
    section: 'ERP-Ecom',
    product: 'erp',
    items: [
      { to: '/erp', label: 'Overview', icon: Gauge, end: true },
      { to: '/erp/workspaces', label: 'Workspaces', icon: Boxes },
      { to: '/erp/signup-requests', label: 'Signup requests', icon: Inbox },
      { to: '/erp/signups', label: 'Signups & trials', icon: UserPlus },
      { to: '/erp/upgrade-requests', label: 'Upgrade requests', icon: ArrowUpCircle },
      { to: '/erp/billing', label: 'Billing', icon: Receipt },
      { to: '/erp/audit', label: 'Audit log', icon: History },
      { to: '/erp/operators', label: 'Operators', icon: UserCog, owner: true },
      { to: '/erp/security', label: 'Security', icon: KeyRound },
    ],
  },
];

export function Layout() {
  const { operator, hisabixOperator, erp, signOut } = useAuth();
  const roleIn = (p?: Product) => (p === 'erp' ? erp?.operator.role : p === 'hisabix' ? hisabixOperator?.role : operator?.role);
  const connected = (p?: Product) => (p === 'erp' ? !!erp : p === 'hisabix' ? !!hisabixOperator : true);
  return (
    <div className="min-h-screen flex">
      <aside className="w-60 shrink-0 bg-slate-900 text-slate-200 flex flex-col">
        <div className="flex items-center gap-2 px-5 py-5">
          <div className="size-9 rounded-lg bg-brand grid place-items-center text-white">
            <ShieldCheck size={20} />
          </div>
          <div className="font-bold text-white">Omni Admin</div>
        </div>
        <nav className="flex-1 px-3 space-y-5">
          {nav.map((g) => (
            <div key={g.section ?? 'top'}>
              {g.section && (
                <div className="px-3 pb-1 text-xs uppercase tracking-wide text-slate-500 flex items-center justify-between">
                  {g.section}
                  {!connected(g.product) && <span className="normal-case tracking-normal text-amber-400">not connected</span>}
                </div>
              )}
              {g.items
                .filter((i) => !i.owner || roleIn(g.product) === 'owner')
                .map((i) => (
                  <NavLink
                    key={i.to}
                    to={i.to}
                    end={i.end}
                    className={({ isActive }) =>
                      cx('flex items-center gap-3 rounded-lg px-3 py-2 text-sm', isActive ? 'bg-slate-800 text-white' : 'hover:bg-slate-800/60')
                    }
                  >
                    <i.icon size={17} />
                    {i.label}
                  </NavLink>
                ))}
            </div>
          ))}
        </nav>
        <div className="border-t border-slate-800 p-4 text-sm">
          <div className="font-medium text-white">{operator?.name}</div>
          <div className="text-slate-400 text-xs">{operator?.email}</div>
          <div className="mt-2 flex flex-wrap gap-1 text-xs">
            <span className={cx('rounded px-1.5 py-0.5', hisabixOperator ? 'bg-green-900/60 text-green-200' : 'bg-slate-800 text-slate-500')}>
              Hisabix{hisabixOperator ? ` · ${hisabixOperator.role}` : ' · off'}
            </span>
            <span className={cx('rounded px-1.5 py-0.5', erp ? 'bg-green-900/60 text-green-200' : 'bg-slate-800 text-slate-500')}>
              ERP{erp ? ` · ${erp.operator.role}` : ' · off'}
            </span>
          </div>
          <button onClick={signOut} className="mt-3 flex items-center gap-2 text-slate-400 hover:text-white cursor-pointer">
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </aside>
      <main className="flex-1 min-w-0 p-8">
        <Outlet />
      </main>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="text-slate-500 text-sm mt-1">{subtitle}</p>}
      </div>
      <div className="flex gap-2">{actions}</div>
    </div>
  );
}
