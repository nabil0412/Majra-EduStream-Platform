import { useEffect, useRef, useState } from 'react';
import { isCloudinaryConfigured, uploadImage } from '../../services/cloudinary.service';
import {
    type EducatorProfile as EducatorProfileType,
    getEducatorProfile,
    updateEducatorProfile,
} from '../../services/profile.service';
import { getMyStreams } from '../../services/streams.service';
import './EducatorProfile.css';
import { API_BASE, authHeader } from '../../services/api';

const STATS_API = `${API_BASE}/educator`;

interface Stream {
  _id: string;
  title: string;
  scheduledAt?: string;
  durationSeconds?: number;
  viewers?: number;
  isLive?: boolean;
  isCompleted?: boolean;
  isCancelled?: boolean;
  thumbnail?: string;
}

interface Stats {
  followers: number;
  totalStreams: number;
  avgViewers: number;
  timeTaughtSeconds: number;
}

function fmt(n: number) {
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(n);
}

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

function initialsOf(name: string) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
}

type TabKey = 'upcoming' | 'past';

export default function EducatorProfile() {
  const educatorId = localStorage.getItem('userId') ?? '';
  const [profile, setProfile] = useState<EducatorProfileType | null>(null);
  const [stats, setStats]     = useState<Stats | null>(null);
  const [streams, setStreams] = useState<Stream[]>([]);
  const [tab, setTab]         = useState<TabKey>('upcoming');

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio]   = useState('');
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState('');

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover,  setUploadingCover]  = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef  = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!educatorId) return;

    (async () => {
      try {
        const [prof, statsRes, myStreams] = await Promise.all([
          getEducatorProfile(educatorId),
          fetch(`${STATS_API}/stats/${educatorId}`, { headers: authHeader() }).then(r => r.json()),
          getMyStreams(),
        ]);
        setProfile(prof);
        setEditName(prof.name);
        setEditBio(prof.bio ?? '');
        setStats(statsRes);
        setStreams(Array.isArray(myStreams) ? myStreams : []);
      } catch {
        setError('Failed to load profile');
      }
    })();
  }, [educatorId]);

  const now = new Date();
  const upcoming = streams.filter(s => !s.isCompleted && !s.isCancelled && new Date(s.scheduledAt ?? 0) >= now);
  const past     = streams.filter(s => s.isCompleted);

  const handleImageUpload = async (
    file: File,
    field: 'avatar' | 'cover',
    setBusy: (v: boolean) => void
  ) => {
    if (!isCloudinaryConfigured()) {
      setError('Cloudinary is not configured');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const url = await uploadImage(file, 'edustream/avatars');
      const updated = await updateEducatorProfile(educatorId, { [field]: url });
      setProfile(updated);
      if (field === 'avatar') {
        localStorage.setItem('educatorName', updated.name);
      }
    } catch (err: any) {
      setError(err?.message ?? 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdits = async () => {
    setSaving(true);
    setError('');
    try {
      const updated = await updateEducatorProfile(educatorId, {
        name: editName.trim(),
        bio: editBio.trim(),
      });
      setProfile(updated);
      localStorage.setItem('educatorName', updated.name);
      setEditing(false);
    } catch (err: any) {
      setError(err?.message ?? 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return <div className="page"><p className="text-(--fg-2)">Loading profile…</p></div>;
  }

  return (
    <div className="page page--wide">
      {error && <div className="alert-error mb-4">{error}</div>}

      <section className="prof-card">
        <div
          className={`prof-cover${profile.cover ? ' prof-cover--filled' : ''}`}
          onClick={() => coverInputRef.current?.click()}
        >
          {profile.cover ? (
            <img src={profile.cover} alt="Cover" />
          ) : (
            <span className="prof-cover-placeholder">
              {uploadingCover ? 'Uploading cover…' : 'Click to upload cover photo'}
            </span>
          )}
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => {
              const f = e.target.files?.[0];
              if (f) handleImageUpload(f, 'cover', setUploadingCover);
            }}
          />
        </div>

        <div className="prof-body">
          <div className="prof-avatar-wrap" onClick={() => avatarInputRef.current?.click()}>
            {profile.avatar ? (
              <img src={profile.avatar} alt={profile.name} className="prof-avatar-img" />
            ) : (
              <div className="prof-avatar-fallback">{initialsOf(profile.name)}</div>
            )}
            <span className="prof-avatar-edit">
              {uploadingAvatar ? '…' : 'Edit'}
            </span>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) handleImageUpload(f, 'avatar', setUploadingAvatar);
              }}
            />
          </div>

          <div className="prof-identity">
            {editing ? (
              <input
                className="input prof-name-input"
                value={editName}
                onChange={e => setEditName(e.target.value)}
              />
            ) : (
              <h1 className="prof-name">{profile.name}</h1>
            )}
            <p className="prof-email">{profile.email}</p>
          </div>

          <div className="prof-actions">
            {editing ? (
              <>
                <button
                  className="btn-accent"
                  onClick={handleSaveEdits}
                  disabled={saving}
                >
                  {saving ? 'Saving…' : 'Save'}
                </button>
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setEditing(false);
                    setEditName(profile.name);
                    setEditBio(profile.bio ?? '');
                  }}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button className="btn-secondary" onClick={() => setEditing(true)}>
                Edit profile
              </button>
            )}
          </div>
        </div>

        <div className="prof-stats-row">
          <div className="prof-stat">
            <span className="prof-stat-value">{stats ? fmt(stats.followers) : '—'}</span>
            <span className="prof-stat-label">followers</span>
          </div>
          <div className="prof-stat">
            <span className="prof-stat-value">{stats ? fmtTimeTaught(stats.timeTaughtSeconds) : '—'}</span>
            <span className="prof-stat-label">time streamed</span>
          </div>
          <div className="prof-bio">
            {editing ? (
              <textarea
                className="input"
                rows={2}
                value={editBio}
                onChange={e => setEditBio(e.target.value)}
                placeholder="Write a short bio"
              />
            ) : (
              profile.bio || <span className="prof-bio-empty">No bio yet.</span>
            )}
          </div>
        </div>
      </section>

      <div className="prof-tabs">
        <button
          className={`prof-tab${tab === 'upcoming' ? ' prof-tab--active' : ''}`}
          onClick={() => setTab('upcoming')}
        >
          Upcoming
        </button>
        <button
          className={`prof-tab${tab === 'past' ? ' prof-tab--active' : ''}`}
          onClick={() => setTab('past')}
        >
          Past streams
        </button>
      </div>

      <StreamGrid streams={tab === 'upcoming' ? upcoming : past} kind={tab} />
    </div>
  );
}

function StreamGrid({ streams, kind }: { streams: Stream[]; kind: TabKey }) {
  if (streams.length === 0) {
    return (
      <div className="prof-empty">
        {kind === 'upcoming' ? 'No upcoming streams scheduled.' : 'No past streams yet.'}
      </div>
    );
  }

  return (
    <div className="prof-grid">
      {streams.map(s => <StreamCard key={s._id} stream={s} />)}
    </div>
  );
}

function StreamCard({ stream }: { stream: Stream }) {
  const dateStr = stream.scheduledAt
    ? new Date(stream.scheduledAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';

  return (
    <div className="prof-card-stream">
      <div className={`prof-card-thumb${stream.thumbnail ? '' : ' prof-card-thumb--empty'}`}>
        {stream.thumbnail
          ? <img src={stream.thumbnail} alt={stream.title} />
          : <span>thumbnail · stream</span>}
        {stream.isLive && <span className="prof-card-live">● LIVE</span>}
        {!!stream.durationSeconds && (
          <span className="prof-card-duration">{fmtTimeTaught(stream.durationSeconds)}</span>
        )}
      </div>
      <div className="prof-card-body">
        <h3 className="prof-card-title">{stream.title}</h3>
        <p className="prof-card-meta">
          {dateStr}
          {stream.viewers ? ` · ${fmt(stream.viewers)} viewers` : ''}
        </p>
      </div>
    </div>
  );
}
