import { useEffect, useState } from 'react';
import { API_BASE, authHeader } from '../../services/api';

const API = `${API_BASE}/educator`;

function fmt(n: number) {
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(n);
}

// Show minutes + seconds for streams under an hour; hours + minutes otherwise.
function fmtDuration(totalSeconds: number) {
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

interface MonthlyData { month: string; viewers: number; followers: number; }
interface TopStream { id: string; title: string; date: string; durationSeconds: number; viewers: number; }
interface Analytics {
  totalViewers: number; totalStreams: number; totalComments: number;
  followers: number; monthlyData: MonthlyData[]; topStreams: TopStream[];
}

export default function EducatorAnalytics() {
  const educatorId = localStorage.getItem('userId') ?? '';
  const [data, setData] = useState<Analytics | null>(null);

  useEffect(() => {
    if (!educatorId) return;
    fetch(`${API}/analytics/${educatorId}`, { headers: authHeader() })
      .then((r) => r.json())
      .then(setData);
  }, [educatorId]);

  return (
    <div className="page">
      <h1 className="page-title mb-7">Analytics</h1>

      {/* Summary stats */}
      <div className="stat-grid">
        {[
          { label: 'Total Viewers', value: data ? fmt(data.totalViewers) : '—' },
          { label: 'Total Streams', value: data ? String(data.totalStreams) : '—' },
          { label: 'Followers', value: data ? fmt(data.followers) : '—' },
        ].map(({ label, value }) => (
          <div key={label} className="stat-card">
            <div className="stat-label">{label}</div>
            <div className="stat-value">{value}</div>
          </div>
        ))}
      </div>

      <div className="edu-analytics-layout">
        {/* Monthly viewers */}
        <div className="card">
          <h2 className="text-base font-semibold text-(--fg-0) mb-5">Monthly viewers</h2>
          {data?.monthlyData.map((m) => {
            const max = Math.max(...(data?.monthlyData.map((x) => x.viewers) ?? [1]));
            const pct = Math.round((m.viewers / max) * 100);
            return (
              <div key={m.month} className="bar-row">
                <div className="bar-label">{m.month}</div>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${pct}%` }} /></div>
                <div className="bar-value">{fmt(m.viewers)}</div>
              </div>
            );
          })}
        </div>

        {/* Top streams */}
        <div className="card">
          <h2 className="text-base font-semibold text-(--fg-0) mb-4">Top performing streams</h2>
          {data?.topStreams.map((s, i) => (
            <div key={s.id} className={`flex gap-3.5 items-center py-3 ${i < (data.topStreams.length - 1) ? 'border-b border-(--line-soft)' : ''}`}>
              <div className="rank-badge">{i + 1}</div>
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-semibold text-(--fg-0) overflow-hidden text-ellipsis whitespace-nowrap">{s.title}</div>
                <div className="text-[11px] text-(--fg-3) mt-0.5">{fmtDuration(s.durationSeconds)} · {new Date(s.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</div>
              </div>
              <div className="text-[13px] font-semibold text-(--ok) shrink-0">{fmt(s.viewers)} viewers</div>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
}
