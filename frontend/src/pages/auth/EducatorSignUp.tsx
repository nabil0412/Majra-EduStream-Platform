import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { registerEducator, saveStreamCredentials, saveTokens } from '../../services/auth.service';

const SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'History', 'English', 'Programming', 'Design', 'Business'];

const EducatorSignUp = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bio, setBio] = useState('');
  const [subject, setSubject] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await registerEducator({ name, email, password, bio: bio || undefined, subject: subject || undefined });
      saveTokens(response.accessToken, response.refreshToken);
      saveStreamCredentials(response.streamUserId, response.streamToken);
      localStorage.setItem('userId', response.educator.id ?? response.educator._id ?? '');
      localStorage.setItem('userRole', 'educator');
      localStorage.setItem('educatorName', response.educator.name);
      navigate('/educator-home');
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
          <div className="auth-badge">For educators across MENA</div>

          <h1 className="auth-h1">
            Teach thousands of <span className="auth-accent">students</span> who are ready to learn.
          </h1>
          <p className="auth-subtitle">
            Go live, schedule sessions, and build a following across the MENA region — all in one place.
          </p>

          <div className="auth-stats">
            {[['50k+', 'active students'], ['14', 'MENA countries'], ['Free', 'to start']].map(([val, lbl]) => (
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
          <p className="auth-eyebrow">Start teaching today</p>
          <h2 className="auth-h2">Create educator account</h2>
          <p className="auth-desc">Educator account · takes 30 seconds.</p>

          {error && <div className="alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="auth-form auth-form--wide">
            <div className="field">
              <label className="field-label">Full name</label>
              <input className="input" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Omar Khalil" required />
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
                Bio <span className="text-(--fg-3) font-normal">(optional)</span>
              </label>
              <textarea className="input" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell students what you teach and your experience…" rows={3} />
            </div>
            <div className="field">
              <label className="field-label">
                Subject you teach <span className="text-(--fg-3) font-normal">(optional)</span>
              </label>
              <select className="input" value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="">— Select a subject —</option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={loading} className="btn btn-primary">
              {loading ? 'Creating account…' : 'Create educator account'}
            </button>
          </form>

          <p className="auth-footer">
            Already have an account?{' '}
            <Link to="/login" className="auth-link">Sign in</Link>
            {' · '}
            <Link to="/signup" className="auth-link">Sign up as Student</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default EducatorSignUp;
