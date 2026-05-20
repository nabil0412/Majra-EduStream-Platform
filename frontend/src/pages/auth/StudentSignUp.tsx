import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { registerStudent, saveStreamCredentials, saveTokens } from '../../services/auth.service';

const SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'History', 'English', 'Programming', 'Design', 'Business'];

const StudentSignUp = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const toggleInterest = (subject: string) =>
    setInterests((prev) =>
      prev.includes(subject) ? prev.filter((s) => s !== subject) : [...prev, subject]
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await registerStudent({
        name,
        email,
        password,
        interests,
      });
      saveTokens(response.accessToken, response.refreshToken);
      saveStreamCredentials(response.streamUserId, response.streamToken);
      localStorage.setItem('userId', response.user.id);
      localStorage.setItem('userRole', 'student');
      localStorage.setItem('userName', response.user.name);
      navigate('/home');
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      setError(error.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">

      {/* ── Left panel ── */}
      <div className="auth-left">
        <div className="auth-brand">
          <div className="auth-logo-icon"><div className="auth-logo-play" /></div>
          <span className="text-(--fg-0) font-bold text-lg tracking-tight">Majra</span>
        </div>

        <div className="auth-hero">
          <div className="auth-badge">Join the learning community</div>

          <h1 className="auth-h1">
            Learn from the <span className="auth-accent">best educators</span> in the region.
          </h1>
          <p className="auth-subtitle">
            Follow educators you love, get notified when they go live, and grow your skills every day.
          </p>

          <div className="auth-stats">
            {[['1,200+', 'verified educators'], ['14', 'MENA countries'], ['Free', 'to join']].map(([val, lbl]) => (
              <div key={lbl}>
                <div className="auth-stat-val">{val}</div>
                <div className="auth-stat-lbl">{lbl}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="auth-right">
        <div className="auth-form-wrap">
          <p className="auth-eyebrow">Get started for free</p>
          <h2 className="auth-h2">Create your account</h2>
          <p className="auth-desc">Student account · takes 30 seconds.</p>

          {error && <div className="alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="auth-form auth-form--wide">
            <div className="field">
              <label className="field-label">Full name</label>
              <input className="input" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Mariam Saad" required />
            </div>
            <div className="field">
              <label className="field-label">Email</label>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
            </div>
            <div className="field">
              <label className="field-label">Password</label>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required minLength={8} />
              <p className="field-hint">Min 8 chars, uppercase, lowercase, number, and special character.</p>
            </div>
            <div className="field">
              <label className="field-label">
                Interests <span className="text-(--fg-3) font-normal">(optional)</span>
              </label>
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setDropdownOpen((o) => !o)}
                  className="input w-full text-left flex items-center justify-between"
                >
                  <span className={interests.length ? 'text-(--fg-0)' : 'text-(--fg-3)'}>
                    {interests.length ? interests.join(', ') : 'Select your interests…'}
                  </span>
                  <span className="text-(--fg-3) ml-2">▾</span>
                </button>
                {dropdownOpen && (
                  <div className="absolute z-20 mt-1 w-full bg-(--bg-1) border border-(--line) rounded-xl shadow-lg py-1 max-h-56 overflow-y-auto">
                    {SUBJECTS.map((s) => (
                      <label
                        key={s}
                        className="flex items-center gap-3 px-4 py-2 cursor-pointer hover:bg-(--bg-2) transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={interests.includes(s)}
                          onChange={() => toggleInterest(s)}
                          className="w-4 h-4 accent-(--accent)"
                        />
                        <span className="text-sm text-(--fg-1)">{s}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn btn-primary">
              {loading ? 'Creating account…' : 'Create account'}
            </button>
          </form>

          <p className="auth-footer">
            Already have an account?{' '}
            <Link to="/login" className="auth-link">Sign in</Link>
            {' · '}
            <Link to="/educator-signup" className="auth-link">Sign up as Educator</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default StudentSignUp;