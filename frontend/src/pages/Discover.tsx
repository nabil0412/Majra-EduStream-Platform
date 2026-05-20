import { Search, SlidersHorizontal, Users, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import EducatorCard from '../components/EducatorCard';
import { discoverEducators, followEducator, unfollowEducator } from '../services/educators.service';
import { getStudentProfile } from '../services/profile.service';
import type { Educator } from '../types/educator.types';

const SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'History', 'English', 'Programming', 'Design', 'Business'];

export default function Discover() {
  const [educators, setEducators] = useState<Educator[]>([]);
  const [followedIds, setFollowedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [activeSubject, setActiveSubject] = useState('');
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load initial data + followed state
  useEffect(() => {
    const userId = localStorage.getItem('userId');
    Promise.all([
      discoverEducators(),
      userId ? getStudentProfile(userId) : Promise.resolve(null),
    ])
      .then(([data, profile]) => {
        setEducators(data);
        if (profile?.followedEducators) {
          setFollowedIds(new Set(profile.followedEducators.map(e => typeof e === 'string' ? e : e._id)));
        }
      })
      .catch(() => setError('Could not load educators.'))
      .finally(() => setLoading(false));
  }, []);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await discoverEducators(query || undefined);
        setEducators(data);
        setError('');
      } catch {
        setError('Search failed.');
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query]);

  const clearSearch = () => setQuery('');

  // Client-side filters: hide already-followed, then apply subject
  const displayed = educators
    .filter((e) => !followedIds.has(e._id))
    .filter((e) => !activeSubject || e.subject === activeSubject);

  const handleToggleFollow = async (id: string, currently: boolean) => {
    setFollowedIds((prev) => {
      const next = new Set(prev);
      currently ? next.delete(id) : next.add(id);
      return next;
    });
    setEducators((prev) =>
      prev.map((e) => e._id === id ? { ...e, followers: e.followers + (currently ? -1 : 1) } : e)
    );
    try {
      currently ? await unfollowEducator(id) : await followEducator(id);
    } catch {
      // revert
      setFollowedIds((prev) => {
        const next = new Set(prev);
        currently ? next.add(id) : next.delete(id);
        return next;
      });
      setEducators((prev) =>
        prev.map((e) => e._id === id ? { ...e, followers: e.followers + (currently ? 1 : -1) } : e)
      );
    }
  };

  return (
    <div className="page">

      {/* Header */}
      <div className="mb-7">
        <h1 className="page-title page-title--sm">Discover educators</h1>
        <p className="page-desc">Find and follow educators to get notified when they go live.</p>
      </div>

      {/* Search bar */}
      <div className="search-box">
        <Search size={16} className="search-icon" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name…"
          className="search-input"
        />
        {query && (
          <button onClick={clearSearch} className="search-clear">
            <X size={15} />
          </button>
        )}
      </div>

      {/* Subject filter pills */}
      <div className="pills-row">
        <SlidersHorizontal size={14} className="text-(--fg-3)" />
        <button onClick={() => setActiveSubject('')} className={`pill ${activeSubject === '' ? 'pill--on' : ''}`}>
          All
        </button>
        {SUBJECTS.map((s) => (
          <button
            key={s}
            onClick={() => setActiveSubject(activeSubject === s ? '' : s)}
            className={`pill ${activeSubject === s ? 'pill--on' : ''}`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Results summary */}
      <div className="results-row">
        <Users size={15} className="text-(--fg-3)" />
        <span>
          {loading ? 'Loading…' : searching ? 'Searching…' : `${displayed.length} educator${displayed.length !== 1 ? 's' : ''} found`}
        </span>
        {(query || activeSubject) && !loading && (
          <span className="text-[12px] text-(--fg-3)">
            {query && <>for "<strong className="text-(--fg-1)">{query}</strong>"</>}
            {query && activeSubject && ' · '}
            {activeSubject && <strong className="text-(--fg-1)">{activeSubject}</strong>}
          </span>
        )}
      </div>

      {/* Error */}
      {error && <div className="alert-error mb-5">{error}</div>}

      {/* Grid */}
      {loading ? (
        <div className="edu-grid">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 240 }} />
          ))}
        </div>
      ) : displayed.length === 0 ? (
        <div className="empty-state">
          <Search size={40} className="text-(--fg-3) mx-auto mb-4" />
          <p className="text-base font-semibold text-(--fg-0) mb-1.5">No educators found</p>
          <p className="text-sm text-(--fg-2)">
            {query ? `Try a different name or clear the search.` : `No educators match the selected filter.`}
          </p>
          {(query || activeSubject) && (
            <button onClick={() => { clearSearch(); setActiveSubject(''); }} className="btn-accent mt-4">
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="edu-grid">
          {displayed.map((educator) => (
            <EducatorCard
              key={educator._id}
              educator={educator}
              isFollowing={followedIds.has(educator._id)}
              onToggleFollow={handleToggleFollow}
            />
          ))}
        </div>
      )}
    </div>
  );
}
