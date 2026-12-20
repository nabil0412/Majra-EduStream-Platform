import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMyStreams } from '../../services/streams.service';
import { API_BASE, authHeader } from '../../services/api';

const API = `${API_BASE}/educator`;

function fmt(n: number) {
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(n);
}
function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
// Show minutes + seconds for streams under an hour; hours + minutes otherwise.
function fmtTimeTaught(totalSeconds: number) {
  if (!totalSeconds || totalSeconds < 0) return '0m 0s';
  if (totalSeconds < 3600) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}m ${s}s`;
  }
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.round((totalSeconds % 3600) / 60);
  return `${h}h ${m}m`;
}

interface Stream {
  _id: string;
  title: string;
  date?: string;
  scheduledAt?: string;
  duration?: number;
  viewers?: number;
  isUpcoming?: boolean;
  isLive?: boolean;
  isCompleted?: boolean;
  isCancelled?: boolean;
  thumbnail?: string;
}
interface StatsTrends {
  followersThisMonth: number;
  streamsThisMonth: number;
  avgViewersThisMonth: number | null;
  avgViewersLastMonth: number | null;
  timeTaughtSecondsThisMonth: number;
}
interface Stats { name: string; followers: number; totalStreams: number; avgViewers: number; timeTaughtSeconds: number; trends?: StatsTrends; }

export default function EducatorHome() {
  const navigate = useNavigate();
  const educatorId = localStorage.getItem('userId') ?? '';
  const [stats, setStats] = useState<Stats | null>(null);
  const [upcoming, setUpcoming] = useState<Stream[]>([]);
  const [recent, setRecent] = useState<Stream[]>([]);

  const fetchData = () => {
    if (!educatorId) return;
    Promise.all([
      fetch(`${API}/stats/${educatorId}`, { headers: authHeader() }).then((r) => r.json()),
      getMyStreams(),
    ]).then(([s, streams]) => {
      setStats(s);
      const now = new Date();
      const all: Stream[] = Array.isArray(streams) ? streams : [];
      setUpcoming(all.filter(s => !s.isCompleted && !s.isCancelled && new Date(s.scheduledAt ?? s.date ?? 0) >= now));
      setRecent(all.filter(s => s.isCompleted));
    });
  };

  useEffect(() => {
    fetchData();
    // Refetch when the tab/window regains focus (e.g. returning from schedule page)
    window.addEventListener('focus', fetchData);
    return () => window.removeEventListener('focus', fetchData);
  }, [educatorId]);

  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const thisMonthName = MONTH_NAMES[new Date().getMonth()];

  function fmtViewersTrend(thisMonth: number | null | undefined, lastMonth: number | null | undefined): string {
    if (thisMonth == null || lastMonth == null) return 'No data yet';
    if (lastMonth === 0) return thisMonth > 0 ? `${thisMonth} avg this month` : 'No data yet';
    const pct = Math.round(((thisMonth - lastMonth) / lastMonth) * 100);
    return `${pct >= 0 ? '+' : ''}${pct}% vs last month`;
  }

  const statCards = stats
    ? [
        {
          label: 'Followers',
          value: fmt(stats.followers),
          trend: stats.trends
            ? stats.trends.followersThisMonth > 0
              ? `+${fmt(stats.trends.followersThisMonth)} this month`
              : `No new followers in ${thisMonthName}`
            : '—',
        },
        {
          label: 'Streams (Lifetime)',
          value: String(stats.totalStreams),
          trend: stats.trends
            ? stats.trends.streamsThisMonth > 0
              ? `${stats.trends.streamsThisMonth} in ${thisMonthName}`
              : `None in ${thisMonthName}`
            : '—',
        },
        {
          label: 'Avg. Viewers',
          value: fmt(stats.avgViewers),
          trend: stats.trends
            ? fmtViewersTrend(stats.trends.avgViewersThisMonth, stats.trends.avgViewersLastMonth)
            : '—',
        },
        {
          label: 'Time Taught',
          value: fmtTimeTaught(stats.timeTaughtSeconds),
          trend: stats.trends
            ? stats.trends.timeTaughtSecondsThisMonth > 0
              ? `+${fmtTimeTaught(stats.trends.timeTaughtSecondsThisMonth)} this month`
              : `None in ${thisMonthName}`
            : '—',
        },
      ]
    : [];

  return (
    <div className="page page--wide">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {stats?.name?.split(' ')[0] ?? '—'}</h1>
          <p className="page-desc">
            {stats ? `You have ${fmt(stats.followers)} followers.` : 'Loading your dashboard…'}
          </p>
        </div>
        <div className="edu-actions">
          <button className="btn btn-secondary" onClick={() => navigate('/educator-golive')}>▷ Go live now</button>
          <button className="btn btn-accent" onClick={() => navigate('/educator-schedule')}>＋ Schedule stream</button>
        </div>
      </div>

      {/* Stats */}
      <div className="stat-grid">
        {stats
          ? statCards.map(({ label, value, trend }) => (
              <div key={label} className="stat-card">
                <div className="stat-label">{label}</div>
                <div className="stat-value">{value}</div>
                <div className="stat-trend">{trend}</div>
              </div>
            ))
          : [...Array(4)].map((_, i) => <div key={i} className="stat-skeleton" />)}
      </div>

      <div className="edu-home-layout">
        <div className="flex flex-col gap-7">
          {/* Upcoming */}
          <div>
            <h2 className="text-lg font-semibold text-(--fg-0) mb-3.5">Upcoming streams</h2>
            <div className="stream-list">
              {upcoming.length === 0
                ? <div className="stream-empty">No upcoming streams scheduled.</div>
                : upcoming.map((s) => <StreamRow key={s._id} stream={s} />)}
            </div>
          </div>

          {/* Recent */}
          <div>
            <h2 className="text-lg font-semibold text-(--fg-0) mb-3.5">Recent streams</h2>
            <div className="stream-list">
              {recent.length === 0
                ? <div className="stream-empty">No past streams yet.</div>
                : recent.map((s) => (
                    <div key={s._id} className="stream-row">
                      {s.thumbnail
                        ? <img src={s.thumbnail} alt={s.title} className="stream-thumb" />
                        : <div className="stream-thumb" />}
                      <div className="stream-info">
                        <div className="stream-title">{s.title}</div>
                        <div className="stream-meta">
                          {fmtDate(s.scheduledAt ?? s.date ?? '')}
                          {s.duration ? ` · ${s.duration} min` : ''}
                          {s.viewers ? ` · ${fmt(s.viewers)} viewers` : ''}
                        </div>
                      </div>
                    </div>
                  ))}
            </div>
          </div>

          <div className="card">
            <div className="text-[15px] font-semibold text-(--fg-0) mb-3">Tips for educators</div>
            <p className="text-[13px] text-(--fg-2) leading-relaxed">
              Streams scheduled at least 3 days ahead get 2.4× more reminders set.{' '}
              <span className="text-(--accent) cursor-pointer" onClick={() => navigate('/educator-schedule')}>Schedule early →</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function StreamRow({ stream }: { stream: Stream }) {
  const dateStr = stream.scheduledAt ?? stream.date ?? '';
  return (
    <div className="stream-row">
      {stream.thumbnail
        ? <img src={stream.thumbnail} alt={stream.title} className="stream-thumb" />
        : <div className="stream-thumb" />}
      <div className="stream-info">
        <div className="stream-title">{stream.title}</div>
        <div className="stream-meta">
          {dateStr ? new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
          {stream.duration ? ` · ${stream.duration} min` : ''}
        </div>
      </div>
      {stream.isLive
        ? <span className="stream-badge stream-badge--live">Live</span>
        : <span className="stream-badge">Upcoming</span>
      }
    </div>
  );
}
