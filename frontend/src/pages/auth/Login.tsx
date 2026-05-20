import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loginStudent, saveStreamCredentials, saveTokens } from '../../services/auth.service';

const Login = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await loginStudent({ email, password });
      saveTokens(response.accessToken, response.refreshToken);
      saveStreamCredentials(response.streamUserId, response.streamToken);
      localStorage.setItem('userId', response.user.id ?? (response.user as any)._id);
      localStorage.setItem('userRole', response.user.role ?? 'student');
      if (response.user.role === 'educator') {
        localStorage.setItem('educatorName', response.user.name);
        navigate('/educator-home');
      } else {
        localStorage.setItem('userName', response.user.name);
        navigate('/home');
      }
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
          <div className="auth-badge">For learners across MENA</div>

          <h1 className="auth-h1">
            Live classes that <span className="auth-accent">actually</span> meet you where you are.
          </h1>
          <p className="auth-subtitle">
            Discover educators teaching across MENA, follow the ones you love, and never miss a live session.
          </p>

          <div className="auth-stats">
            {[['1,200+', 'verified educators'], ['14', 'MENA countries'], ['Bilingual', 'AR · EN']].map(([val, lbl]) => (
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
          <p className="auth-eyebrow">Welcome back</p>
          <h2 className="auth-h2">Sign in to Majra</h2>
          <p className="auth-desc">Pick up where you left off.</p>

          {error && <div className="alert-error">{error}</div>}

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="field">
              <label className="field-label">Email</label>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
            </div>
            <div className="field">
              <label className="field-label">Password</label>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
            </div>
            <button type="submit" disabled={loading} className="btn btn-primary">
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="auth-footer">
            <Link to="/signup" className="auth-link">Sign up as Student</Link>
            {' · '}
            <Link to="/educator-signup" className="auth-link">Sign up as Educator</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;