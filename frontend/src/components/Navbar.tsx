import { LogOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { logout } from '../services/auth.service';
import { getEducatorProfile, getStudentProfile } from '../services/profile.service';

export default function Navbar() {
  const navigate = useNavigate();
  const role = localStorage.getItem('userRole');
  const userId = localStorage.getItem('userId') ?? '';
  const userName = (role === 'educator' ? localStorage.getItem('educatorName') : localStorage.getItem('userName')) ?? 'User';
  const [avatarUrl, setAvatarUrl] = useState('');

  useEffect(() => {
    if (!userId) return;
    const fetch = role === 'educator'
      ? getEducatorProfile(userId).then(p => setAvatarUrl(p.avatar ?? ''))
      : getStudentProfile(userId).then(p => setAvatarUrl(p.avatar ?? ''));
    fetch.catch(() => {});
  }, [userId, role]);

  const handleLogout = () => {
    logout();
    localStorage.removeItem('userId');
    localStorage.removeItem('userRole');
    localStorage.removeItem('educatorName');
    localStorage.removeItem('userName');
    navigate('/login');
  };

  const initials = userName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header
      className="flex items-center justify-end px-6 h-14 shrink-0 main-topbar app-topbar"
    >
      <div className="flex items-center gap-4">
        {/* Logout */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 text-sm text-(--fg-2) hover:text-(--danger) transition-colors"
          aria-label="Logout"
        >
          <LogOut size={16} />
          <span>Logout</span>
        </button>

        {/* Avatar + name */}
        <button
          onClick={() => navigate(role === 'educator' ? '/educator-profile' : '/profile')}
          className="flex items-center gap-2 hover:opacity-80 transition-opacity"
        >
          <span className="flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold text-(--fg-0) bg-(--accent-soft) overflow-hidden">
            {avatarUrl
              ? <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
              : initials
            }
          </span>
          <span className="text-sm font-medium text-(--fg-1) app-topbar__name">{userName}</span>
        </button>
      </div>
    </header>
  );
}
