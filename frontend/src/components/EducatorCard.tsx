import { Check } from 'lucide-react';
import type { Educator } from '../types/educator.types';

interface Props {
  educator: Educator;
  isFollowing: boolean;
  onToggleFollow: (id: string, currently: boolean) => void;
}

function initials(name: string) {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatCount(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(n);
}

export default function EducatorCard({ educator, isFollowing, onToggleFollow }: Props) {
  const { _id, name, bio, avatar, cover, followers, totalStreams, subject, country, verified } = educator;

  return (
    <div
      className="flex flex-col rounded-(--r-lg) overflow-hidden"
      style={{ background: 'var(--bg-2)', boxShadow: 'var(--shadow-sm)' }}
    >
      {/* Cover banner */}
      <div
        className="h-36 overflow-hidden flex items-center justify-center"
        style={{ background: 'var(--bg-3)' }}
      >
        {cover
          ? <img src={cover} alt="" className="w-full h-full object-cover" />
          : subject && (
            <span
              className="text-xs tracking-widest"
              style={{ color: 'var(--fg-3)', fontFamily: 'var(--font-mono)' }}
            >
              {subject}
            </span>
          )
        }
      </div>

      {/* Card body */}
      <div className="px-5 pb-5 pt-4 flex flex-col gap-3">
        {/* Avatar row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Avatar */}
            <div
              className="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center text-sm font-bold shrink-0"
              style={{ background: 'var(--bg-0)', color: 'var(--fg-1)' }}
            >
              {avatar
                ? <img src={avatar} alt={name} className="w-full h-full object-cover" />
                : initials(name)
              }
            </div>

            {/* Name + subject/country */}
            <div>
              <div className="flex items-center gap-1">
                <span className="font-semibold text-sm" style={{ color: 'var(--fg-0)' }}>
                  {name}
                </span>
                {verified && (
                  <Check size={13} strokeWidth={3} style={{ color: 'var(--accent)' }} />
                )}
              </div>
              {(subject || country) && (
                <p className="text-xs" style={{ color: 'var(--fg-2)' }}>
                  {[subject, country].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
          </div>

          {/* Follow button */}
          <button
            onClick={() => onToggleFollow(_id, isFollowing)}
            className="text-sm font-semibold px-4 py-1.5 rounded-(--r-sm) transition-colors"
            style={
              isFollowing
                ? {
                    background: 'var(--bg-3)',
                    color: 'var(--fg-1)',
                    border: '1px solid var(--line)',
                  }
                : {
                    background: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }
            }
          >
            {isFollowing ? 'Following' : 'Follow'}
          </button>
        </div>

        {/* Bio */}
        {bio && (
          <p className="text-sm leading-snug line-clamp-2" style={{ color: 'var(--fg-1)' }}>
            {bio}
          </p>
        )}

        {/* Stats */}
        <div className="flex gap-4 text-sm">
          <span style={{ color: 'var(--fg-2)' }}>
            <strong style={{ color: 'var(--fg-0)' }}>{formatCount(followers)}</strong> followers
          </span>
          <span style={{ color: 'var(--fg-2)' }}>
            <strong style={{ color: 'var(--fg-0)' }}>{formatCount(totalStreams)}</strong> streams
          </span>
        </div>
      </div>
    </div>
  );
}
