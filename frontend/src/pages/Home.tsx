import { ChevronRight, Radio } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EducatorCard from '../components/EducatorCard';
import { discoverEducators, followEducator, unfollowEducator } from '../services/educators.service';
import { getStudentProfile } from '../services/profile.service';
import { type FeedStream, getFeed } from '../services/streams.service';
import type { Educator } from '../types/educator.types';
import './Home.css';

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtTime(d: string) {
  return new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function StreamCard({ stream, badge }: { stream: FeedStream; badge?: 'live' | 'upcoming' | 'past' }) {
  const eduName = stream.educator?.name ?? 'Educator';
  const initials = eduName.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="sc-card">
      <div className="sc-thumb">
        {stream.thumbnail
          ? <img src={stream.thumbnail} alt={stream.title} />
          : <div className="sc-thumb-placeholder"><Radio size={28} /></div>
        }
        {badge === 'live' && <span className="sc-live-badge">● LIVE</span>}
      </div>

      <div className="sc-info">
        <div className="sc-title">{stream.title}</div>
        <div className="sc-educator">
          <div className="sc-edu-avatar">{initials}</div>
          <span className="sc-edu-name">{eduName}</span>
        </div>
        <div className="sc-meta">
          {badge === 'past'
            ? fmtDate(stream.scheduledAt)
            : `${fmtDate(stream.scheduledAt)} · ${fmtTime(stream.scheduledAt)}`}
          {stream.viewers > 0 && ` · ${stream.viewers} viewers`}
        </div>
      </div>

      {badge === 'live' && (
        <div className="sc-action">
          <Link to={`/live/${stream._id}`} className="sc-watch-btn">Watch now</Link>
        </div>
      )}
    </div>
  );
}

function Section({ title, streams, badge, emptyMsg }: {
  title: string;
  streams: FeedStream[];
  badge: 'live' | 'upcoming' | 'past';
  emptyMsg: string;
}) {
  if (streams.length === 0) return (
    <div className="feed-section">
      <h2 className="feed-section-title">{title}</h2>
      <p className="feed-section-empty">{emptyMsg}</p>
    </div>
  );

  return (
    <div className="feed-section">
      <h2 className="feed-section-title">{title}</h2>
      <div className="feed-grid">
        {streams.map(s => <StreamCard key={s._id} stream={s} badge={badge} />)}
      </div>
    </div>
  );
}

export default function Home() {
  const [educators, setEducators] = useState<Educator[]>([]);
  const [followedIds, setFollowedIds] = useState<Set<string>>(new Set());
  const [live, setLive]         = useState<FeedStream[]>([]);
  const [upcoming, setUpcoming] = useState<FeedStream[]>([]);
  const [past, setPast]         = useState<FeedStream[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [loadingEdu, setLoadingEdu]   = useState(true);
  const [feedError, setFeedError]     = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const userId = localStorage.getItem('userId');

    Promise.all([
      discoverEducators(),
      userId ? getStudentProfile(userId) : Promise.resolve(null),
    ])
      .then(([data, profile]) => {
        const ids = new Set((profile?.followedEducators ?? []).map(e => typeof e === 'string' ? e : e._id));
        setFollowedIds(ids);
        setEducators(data.filter(e => !ids.has(e._id)).slice(0, 4));
      })
      .finally(() => setLoadingEdu(false));

    getFeed()
      .then(feed => { setLive(feed.live); setUpcoming(feed.upcoming); setPast(feed.past); })
      .catch(() => setFeedError('Could not load your feed.'))
      .finally(() => setLoadingFeed(false));
  }, []);

  const handleToggleFollow = async (id: string, currently: boolean) => {
    setFollowedIds(prev => { const n = new Set(prev); currently ? n.delete(id) : n.add(id); return n; });
    setEducators(prev => prev.map(e => e._id === id ? { ...e, followers: e.followers + (currently ? -1 : 1) } : e));
    try {
      currently ? await unfollowEducator(id) : await followEducator(id);
    } catch {
      setFollowedIds(prev => { const n = new Set(prev); currently ? n.add(id) : n.delete(id); return n; });
      setEducators(prev => prev.map(e => e._id === id ? { ...e, followers: e.followers + (currently ? 1 : -1) } : e));
    }
  };

  const noFeedContent = !loadingFeed && !feedError && live.length === 0 && upcoming.length === 0 && past.length === 0;

  return (
    <div className="home-page">

      {loadingFeed && (
        <div className="feed-skeleton-grid">
          {[...Array(3)].map((_, i) => <div key={i} className="feed-skeleton-item" />)}
        </div>
      )}

      {feedError && <p className="feed-error">{feedError}</p>}

      {noFeedContent && (
        <div className="feed-empty-banner">
          <p>Your feed is empty</p>
          <span>Follow educators below to see their live and upcoming streams here.</span>
        </div>
      )}

      {!loadingFeed && !feedError && (
        <>
          <Section title="Live now"        streams={live}     badge="live"     emptyMsg="No streams are live right now from educators you follow." />
          <Section title="Upcoming streams" streams={upcoming} badge="upcoming" emptyMsg="No upcoming streams from educators you follow." />
          <Section title="Past streams"    streams={past}     badge="past"     emptyMsg="No past streams yet." />
        </>
      )}

      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-(--fg-0)">Educators for you</h2>
        <button
          onClick={() => navigate('/discover')}
          className="flex items-center gap-1 text-sm font-semibold px-4 py-2 rounded-(--r-md) transition-colors border border-(--line) text-(--fg-0) hover:bg-(--bg-3)"
        >
          Discover more <ChevronRight size={15} />
        </button>
      </div>

      {loadingEdu && (
        <div className="grid grid-cols-2 gap-5">
          {[...Array(4)].map((_, i) => <div key={i} className="h-64 rounded-(--r-lg) animate-pulse bg-(--bg-2)" />)}
        </div>
      )}

      {!loadingEdu && (
        <div className="grid grid-cols-2 gap-5">
          {educators.map(ed => (
            <EducatorCard
              key={ed._id}
              educator={ed}
              isFollowing={followedIds.has(ed._id)}
              onToggleFollow={handleToggleFollow}
            />
          ))}
        </div>
      )}
    </div>
  );
}
