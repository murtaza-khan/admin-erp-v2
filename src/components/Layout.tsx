import { NavLink, Outlet } from 'react-router-dom';
import { Boxes, History, LayoutDashboard, LogOut, Mic, PlusCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { cx } from './ui';

const nav = [
  { section: null, items: [{ to: '/', label: 'Overview', icon: LayoutDashboard, end: true }] },
  {
    section: 'Hisabix',
    items: [
      { to: '/hisabix/shops', label: 'Shops', icon: Mic },
      { to: '/hisabix/shops/new', label: 'New shop', icon: PlusCircle, owner: true },
    ],
  },
  { section: 'ERP-Ecom', items: [{ to: '/erp', label: 'Workspaces', icon: Boxes }] },
  { section: 'System', items: [{ to: '/audit', label: 'Audit log', icon: History }] },
];

export function Layout() {
  const { operator, signOut } = useAuth();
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
              {g.section && <div className="px-3 pb-1 text-xs uppercase tracking-wide text-slate-500">{g.section}</div>}
              {g.items
                .filter((i) => !('owner' in i && i.owner) || operator?.role === 'owner')
                .map((i) => (
                  <NavLink
                    key={i.to}
                    to={i.to}
                    end={'end' in i ? i.end : i.to === '/hisabix/shops'}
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
          <div className="text-slate-400 text-xs">{operator?.email} · {operator?.role}</div>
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
