import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { logout } from '../services/auth.service';
import {
  getSubscribedEducators,
  listNotifications,
  markAllNotificationsRead,
  NOTIFICATION_POLL_MS,
  type StoredNotification,
  unsubscribeFromEducator,
} from '../services/notification.service';

interface Notification {
  id: string;
  type: string;
  title?: string;
  message: string;
  time: string;
  streamId?: string;
  read?: boolean;
}

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diffMs / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(iso).toLocaleDateString();
}

interface Educator {
  _id: string;
  name: string;
  email: string;
}

const Notifications = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [educators, setEducators] = useState<Educator[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [eduList, stored] = await Promise.all([
          getSubscribedEducators(),
          listNotifications(),
        ]);
        setEducators(eduList);
        setNotifications(
          (stored as StoredNotification[]).map((n) => ({
            id: n._id,
            type: n.type,
            title: n.title,
            message: n.message,
            time: timeAgo(n.createdAt),
            streamId: n.stream,
            read: n.read,
          }))
        );

        // Mark them all as read once viewed
        markAllNotificationsRead().catch(() => {});
        setError('');
      } catch {
        setError('Failed to load notifications');
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
    // Poll instead of keeping a live connection, so alerts work with any number
    // of backend servers behind the load balancer.
    const timer = window.setInterval(fetchAll, NOTIFICATION_POLL_MS);
    return () => window.clearInterval(timer);
  }, []);

  const handleUnsubscribe = async (educatorId: string) => {
    try {
      await unsubscribeFromEducator(educatorId);
      setEducators((prev) => prev.filter((e) => e._id !== educatorId));
    } catch {
      setError('Failed to unsubscribe');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-(--bg-0) flex items-center justify-center">
        <p className="text-(--fg-2)">Loading notifications...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-(--bg-0) px-4 py-10 content-page">
      <div className="max-w-2xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-8 content-page__header">
          <h1 className="text-3xl font-bold text-(--fg-0)">Majra</h1>
          <div className="flex items-center gap-4">
            <button onClick={() => navigate('/profile')} className="text-sm text-(--fg-2) hover:text-(--fg-0) transition">
              Profile
            </button>
            <button onClick={handleLogout} className="text-sm text-(--fg-2) hover:text-(--fg-0) transition">
              Log out
            </button>
          </div>
        </div>

        {error && <div className="alert-error mb-6">{error}</div>}

        {/* Notifications */}
        <div className="notif-feed">
          <h2 className="text-lg font-semibold text-(--fg-0) mb-4">Notifications</h2>

          {notifications.length === 0 ? (
            <p className="text-(--fg-3) text-sm">No notifications yet.</p>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => {
                const clickable = !!n.streamId;
                return (
                  <div
                    key={n.id}
                    className={`notif-item${clickable ? ' notif-item--clickable' : ''}${n.read ? '' : ' notif-item--unread'}`}
                    onClick={() => clickable && navigate(`/live/${n.streamId}`)}
                  >
                    <div className="notif-dot"></div>
                    <div>
                      {n.title && <p className="text-(--fg-0) text-sm font-semibold">{n.title}</p>}
                      <p className="text-(--fg-1) text-sm">{n.message}</p>
                      <p className="text-(--fg-3) text-xs mt-1">{n.time}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Subscribed Educators */}
        <div className="notif-feed">
          <h2 className="text-lg font-semibold text-(--fg-0) mb-4">Subscribed Educators</h2>

          {educators.length === 0 ? (
            <p className="text-(--fg-3) text-sm">You haven't subscribed to any educators yet</p>
          ) : (
            <div className="space-y-3">
              {educators.map((educator) => (
                <div key={educator._id} className="edu-sub-row">
                  <div>
                    <p className="text-(--fg-0) text-sm font-medium">{educator.name}</p>
                    <p className="text-(--fg-3) text-xs">{educator.email}</p>
                  </div>
                  <button onClick={() => handleUnsubscribe(educator._id)} className="btn-danger">
                    Unsubscribe
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
};

export default Notifications;
