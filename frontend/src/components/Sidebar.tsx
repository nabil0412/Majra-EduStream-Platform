import { Bell, Home, Play, Search, User } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const navItems = [
  { label: 'Home', icon: <Home size={18} />, to: '/home' },
  { label: 'Discover', icon: <Search size={18} />, to: '/discover' },
  { label: 'Notifications', icon: <Bell size={18} />, to: '/notifications' },
];

const accountItems = [
  { label: 'My Profile', icon: <User size={18} />, to: '/profile' },
];

export default function Sidebar() {
  return (
    <aside className="flex flex-col bg-(--bg-1) px-4 py-6 sidebar-border app-sidebar app-sidebar--student">
      {/* Logo */}
      <div className="flex items-center gap-2 mb-8 px-2 sidebar-brand">
        <span className="text-(--accent)">
          <Play size={28} fill="currentColor" />
        </span>
        <span className="text-(--accent) font-bold text-lg tracking-wide">Majra</span>
      </div>

      {/* WATCH */}
      <nav className="flex-1 sidebar-nav">
        <p className="text-xs font-semibold uppercase text-(--fg-3) tracking-widest px-2 mb-2 sidebar-label">
          Watch
        </p>
        <ul className="space-y-1 mb-6 sidebar-list">
          {navItems.map(({ label, icon, to }) => (
            <li key={label}>
              <NavLink
                to={to}
                end
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-(--bg-3) text-(--accent)'
                      : 'text-(--accent) hover:bg-(--bg-3) active:bg-(--bg-3)'
                  }`
                }
              >
                {icon}
                {label}
              </NavLink>
            </li>
          ))}
        </ul>

        {/* ACCOUNT */}
        <p className="text-xs font-semibold uppercase text-(--fg-3) tracking-widest px-2 mb-2 sidebar-label">
          Account
        </p>
        <ul className="space-y-1 sidebar-list">
          {accountItems.map(({ label, icon, to }) => (
            <li key={label}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-(--bg-3) text-(--accent)'
                      : 'text-(--accent) hover:bg-(--bg-3) active:bg-(--bg-3)'
                  }`
                }
              >
                {icon}
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
