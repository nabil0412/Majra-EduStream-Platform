import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { logout } from '../../services/auth.service';
import { isCloudinaryConfigured, uploadImage } from '../../services/cloudinary.service';
import { getStudentProfile, updateStudentProfile } from '../../services/profile.service';
import type { User } from '../../types/user.types';

const SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'History', 'English', 'Programming', 'Design', 'Business'];

const StudentProfile = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const userId = localStorage.getItem('userId') || '';

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await getStudentProfile(userId);
        setUser(data);
        setName(data.name);
        setInterests(data.interests ?? []);
      } catch {
        setError('Failed to load profile');
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [userId]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const updated = await updateStudentProfile(userId, {
        name,
        interests,
      });
      setUser(updated);
      setEditing(false);
      setSuccess('Profile updated successfully');
    } catch {
      setError('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (file: File) => {
    if (!isCloudinaryConfigured()) {
      setError('Image upload is not configured');
      return;
    }
    setUploadingAvatar(true);
    setError('');
    try {
      const url = await uploadImage(file, 'edustream/avatars');
      const updated = await updateStudentProfile(userId, { avatar: url });
      setUser(updated);
      setSuccess('Profile picture updated');
    } catch (err: any) {
      setError(err?.message ?? 'Upload failed');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const toggleInterest = (subject: string) => {
    setInterests((prev) =>
      prev.includes(subject) ? prev.filter((s) => s !== subject) : [...prev, subject]
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-(--bg-0) flex items-center justify-center">
        <p className="text-(--fg-2)">Loading profile...</p>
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
              <button
                onClick={() => navigate('/notifications')}
                className="text-sm text-(--fg-2) hover:text-(--fg-0) transition"
              >
                Notifications
              </button>
              <button
                onClick={handleLogout}
                className="text-sm text-(--fg-2) hover:text-(--fg-0) transition"
              >
                Log out
              </button>
            </div>
        </div>

        {/* Profile Card */}
        <div className="bg-(--bg-1) rounded-2xl p-8 border border-(--line) flex flex-col gap-5">

          {/* Avatar + Name */}
          <div className="flex items-center gap-5">
            <div
              className="profile-avatar relative cursor-pointer group"
              onClick={() => avatarInputRef.current?.click()}
              title="Click to change profile picture"
            >
              {user?.avatar
                ? <img src={user.avatar} alt={user.name} className="w-full h-full object-cover rounded-full" />
                : user?.name?.charAt(0).toUpperCase()
              }
              <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 group-hover:opacity-100 text-white text-xs font-medium transition-opacity">
                {uploadingAvatar ? '…' : 'Edit'}
              </span>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleAvatarUpload(f); }}
              />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-(--fg-0)">{user?.name}</h2>
              <p className="text-(--fg-2) text-sm">{user?.email}</p>
              <span className="tag mt-1">{user?.role}</span>
            </div>
          </div>

          {/* Messages */}
          {error && <div className="alert-error">{error}</div>}
          {success && <div className="alert-success">{success}</div>}

          {/* Fields */}
          <div className="space-y-5">
            <div>
              <label className="field-label mb-2">Full Name</label>
              {editing ? (
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="profile-input"
                />
              ) : (
                <p className="profile-field">{user?.name}</p>
              )}
            </div>

            <div>
              <label className="field-label mb-2">Email</label>
              <p className="profile-field text-(--fg-2)">{user?.email}</p>
            </div>

            <div>
              <label className="field-label mb-2">Interests</label>
              {editing ? (
                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setDropdownOpen((o) => !o)}
                    className="profile-input w-full text-left flex items-center justify-between"
                  >
                    <span className={interests.length ? 'text-(--fg-0)' : 'text-(--fg-3)'}>
                      {interests.length ? interests.join(', ') : 'Select interests…'}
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
              ) : (
                <div className="flex flex-wrap gap-2 profile-field">
                  {user?.interests?.length ? user.interests.map((interest, i) => (
                    <span key={i} className="tag">{interest}</span>
                  )) : (
                    <p className="text-(--fg-3) text-sm">No interests added yet</p>
                  )}
                </div>
              )}
            </div>
          </div>

          
          {/* Followed Educators */}
          <div>
            <label className="field-label mb-2">Followed Educators</label>
            <div className="profile-field">
              {user?.followedEducators?.length ? (
                <div className="flex flex-wrap gap-2">
                  {user.followedEducators.map((educator, i) => (
                    <span key={i} className="tag">
                      {typeof educator === 'object' ? educator.name : educator}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-(--fg-3) text-sm">You haven't followed any educators yet</p>
              )}
            </div>
          </div>

          {/* Buttons */}
          <div className="flex gap-3">
            {editing ? (
              <>
                <button onClick={handleSave} disabled={saving} className="btn-save">
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
                <button onClick={() => setEditing(false)} className="btn-cancel">
                  Cancel
                </button>
              </>
            ) : (
              <button onClick={() => setEditing(true)} className="btn-save">
                Edit Profile
              </button>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

export default StudentProfile;