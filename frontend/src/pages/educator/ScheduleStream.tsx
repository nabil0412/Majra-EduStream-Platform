import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isCloudinaryConfigured, uploadImage } from '../../services/cloudinary.service';
import { scheduleStream } from '../../services/streams.service';

export default function ScheduleStream() {
  const navigate = useNavigate();
  const [title, setTitle]               = useState('');
  const [description, setDesc]          = useState('');
  const [scheduledAt, setScheduled]     = useState('');
  const [topics, setTopics]             = useState('');
  const [thumbnailFile, setThumbFile]   = useState<File | null>(null);
  const [thumbnailPreview, setPreview]  = useState<string>('');
  const [uploading, setUploading]       = useState(false);
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setThumbFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    let thumbnailUrl: string | undefined;

    if (thumbnailFile) {
      if (!isCloudinaryConfigured()) {
        setError('Cloudinary is not configured — add VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET to frontend/.env');
        return;
      }
      setUploading(true);
      try {
        thumbnailUrl = await uploadImage(thumbnailFile);
      } catch (err: any) {
        setError(err.message || 'Image upload failed');
        setUploading(false);
        return;
      }
      setUploading(false);
    }

    setLoading(true);
    try {
      await scheduleStream({
        title,
        description: description || undefined,
        scheduledAt: new Date(scheduledAt).toISOString(),
        topics: topics ? topics.split(',').map(t => t.trim()).filter(Boolean) : undefined,
        thumbnail: thumbnailUrl,
      });
      navigate('/educator-home');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to schedule stream');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <div className="max-w-xl">

        {/* Header */}
        <button
          onClick={() => navigate('/educator-home')}
          className="text-sm text-(--fg-3) hover:text-(--fg-1) mb-6 flex items-center gap-1 transition-colors"
        >
          ← Back to dashboard
        </button>
        <h1 className="page-title mb-1">Schedule a stream</h1>
        <p className="page-desc mb-8">Your stream will appear in your upcoming list and on the home feed.</p>

        {error && <div className="alert-error mb-5">{error}</div>}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">

          <div className="field">
            <label className="field-label">Stream title *</label>
            <input
              className="input"
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Introduction to Calculus"
              required
            />
          </div>

          <div className="field">
            <label className="field-label">Description <span className="text-(--fg-3) font-normal">(optional)</span></label>
            <textarea
              className="input"
              rows={3}
              value={description}
              onChange={e => setDesc(e.target.value)}
              placeholder="What will you cover in this session?"
            />
          </div>

          <div className="field">
            <label className="field-label">Date & time *</label>
            <input
              className="input"
              type="datetime-local"
              value={scheduledAt}
              onChange={e => setScheduled(e.target.value)}
              min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)}
              required
            />
          </div>

          <div className="field">
            <label className="field-label">Topics <span className="text-(--fg-3) font-normal">(optional, comma separated)</span></label>
            <input
              className="input"
              type="text"
              value={topics}
              onChange={e => setTopics(e.target.value)}
              placeholder="math, calculus, derivatives"
            />
          </div>

          <div className="field">
            <label className="field-label">Thumbnail <span className="text-(--fg-3) font-normal">(optional)</span></label>
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`thumb-dropzone${thumbnailPreview ? ' thumb-dropzone--filled' : ''}`}
            >
              {thumbnailPreview ? (
                <img src={thumbnailPreview} alt="Thumbnail preview" />
              ) : (
                <>
                  <div className="text-3xl text-(--fg-3)">🖼</div>
                  <p className="text-sm text-(--fg-2)">Click to upload a thumbnail</p>
                  <p className="text-xs text-(--fg-3)">JPG, PNG, WEBP — max 5 MB</p>
                </>
              )}
            </div>
            {thumbnailPreview && (
              <button
                type="button"
                onClick={() => { setThumbFile(null); setPreview(''); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                className="mt-2 text-xs text-(--danger) hover:underline"
              >
                Remove image
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          <div className="flex gap-3 pt-2 form-actions">
            <button type="submit" disabled={loading || uploading} className="btn btn-accent">
              {uploading ? 'Uploading image…' : loading ? 'Scheduling…' : 'Schedule stream'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/educator-home')}
              className="btn btn-secondary"
            >
              Cancel
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
