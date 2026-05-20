import { BarChart2, Home, LogOut, User } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { logout } from '../services/auth.service';

const navItems = [
  { label: 'Educator Home', icon: <Home size={18} />, to: '/educator-home' },
  { label: 'Analytics', icon: <BarChart2 size={18} />, to: '/educator-analytics' },
  { label: 'My Profile', icon: <User size={18} />, to: '/educator-profile' },
];

const active = 'bg-(--bg-3) text-(--accent)';
const inactive = 'text-(--fg-1) hover:bg-(--bg-2) hover:text-(--fg-0)';

export default function EducatorLayout() {
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    localStorage.removeItem('userId');
    localStorage.removeItem('userRole');
    localStorage.removeItem('educatorName');
    localStorage.removeItem('userName');
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-(--bg-0) app-shell">
      {/* Sidebar */}
      <aside className="flex flex-col gap-6 px-4 py-5 overflow-y-auto bg-(--bg-1) border-r border-(--line-soft) app-sidebar app-sidebar--educator">
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-2 py-1 sidebar-brand">
          <div className="edu-sidebar__logo"><div className="edu-sidebar__logo-play" /></div>
          <span className="font-bold text-[17px] tracking-tight text-(--fg-0)">Majra</span>
        </div>

        {/* Teach nav */}
        <div className="flex flex-col gap-0.5 sidebar-nav">
          <p className="text-[10px] font-semibold tracking-[0.12em] uppercase px-2.5 mb-1.5 text-(--fg-3) sidebar-label">Teach</p>
          {navItems.map(({ label, icon, to }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-2.5 py-2 rounded-(--r-md) text-sm transition-colors ${isActive ? active : inactive}`
              }
            >
              {icon} {label}
            </NavLink>
          ))}
        </div>
      </aside>

      {/* Main */}
      <div className="flex flex-col flex-1 overflow-hidden app-main app-main--educator">
        {/* Topbar */}
        <header className="flex items-center justify-end gap-4 px-7 h-14 border-b border-(--line-soft) bg-(--bg-0) app-topbar">
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-sm text-(--fg-2) hover:text-(--danger) transition-colors"
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
          <div
            onClick={() => navigate('/educator-profile')}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm cursor-pointer border border-(--line-soft) hover:opacity-80 transition-opacity"
          >
            <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold bg-(--accent-bg) text-(--accent)">
              {(localStorage.getItem('educatorName') || 'E').slice(0, 2).toUpperCase()}
            </div>
            <span className="text-(--fg-0) app-topbar__name">{localStorage.getItem('educatorName')?.split(' ')[0] || 'Educator'}</span>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
