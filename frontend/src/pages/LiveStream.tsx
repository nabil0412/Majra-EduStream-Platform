import {
  CallControls, CallingState, ParticipantView, StreamCall,
  StreamTheme, StreamVideo, StreamVideoClient, useCall, useCallStateHooks,
} from '@stream-io/video-react-sdk';
import '@stream-io/video-react-sdk/dist/css/styles.css';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { endStream, getStreamToken, startStream } from '../services/streams.service';
import './LiveStream.css';

interface ChatMsg { id: string; user: string; text: string; time: string; }

const STREAM_API_KEY = import.meta.env.VITE_STREAM_API_KEY as string;

const initials = (name: string) =>
  name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';

const fmtTime = (s: number) => {
  const p = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h > 0 ? `${p(h)}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
};

const readableName = (p: { name?: string; userId?: string }, fallback: string) => {
  const n = p.name ?? p.userId ?? '';
  return /^[a-f0-9]{24}$/i.test(n) ? fallback : (n || fallback);
};

export default function LiveStream() {
  const { streamId } = useParams<{ streamId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isEducator = localStorage.getItem('userRole') === 'educator';
  const passedState = location.state as { callId?: string; streamToken?: string } | null;

  const [client, setClient] = useState<StreamVideoClient | null>(null);
  const [call, setCall]     = useState<any>(null);
  const [error, setError]   = useState('');
  const [loading, setLoading] = useState(true);
  const clientRef = useRef<StreamVideoClient | null>(null);

  useEffect(() => {
    if (!streamId) return;
    let stale = false;
    let localClient: StreamVideoClient | null = null;

    (async () => {
      try {
        const userId = localStorage.getItem('userId')!;
        let userName = (isEducator ? localStorage.getItem('educatorName') : localStorage.getItem('userName')) ?? '';
        let callId: string, streamToken: string;

        if (isEducator && passedState?.callId && passedState?.streamToken) {
          callId = passedState.callId; streamToken = passedState.streamToken;
        } else if (isEducator) {
          ({ callId, streamToken } = await startStream(streamId));
        } else {
          const res = await getStreamToken(streamId);
          callId = res.callId; streamToken = res.streamToken;
          if (!userName && res.userName) userName = res.userName;
        }

        if (stale) return;
        localClient = new StreamVideoClient({
          apiKey: STREAM_API_KEY,
          user: { id: userId, name: userName || 'User' },
          token: streamToken,
        });
        clientRef.current = localClient;
        const liveCall = localClient.call('livestream', callId);
        await liveCall.join({ create: false });
        if (stale) { localClient.disconnectUser().catch(() => {}); return; }
        setClient(localClient);
        setCall(liveCall);
      } catch (err: any) {
        if (!stale) setError(err?.response?.data?.message ?? err?.message ?? 'Failed to join stream');
      } finally {
        if (!stale) setLoading(false);
      }
    })();

    return () => { stale = true; localClient?.disconnectUser().catch(() => {}); clientRef.current = null; };
  }, [streamId]);

  const handleEnd = async () => {
    try { await call?.end(); } catch { /* ignore */ }
    try { await endStream(streamId!); } catch { /* ignore */ }
    navigate('/educator-home');
  };

  const handleLeave = async () => {
    try { await call?.leave(); } catch { /* ignore */ }
    navigate('/home');
  };

  if (loading) return <div className="ls-loading"><p>{isEducator ? 'Starting stream…' : 'Joining stream…'}</p></div>;
  if (error) return (
    <div className="ls-error">
      <p>{error}</p>
      <button onClick={() => navigate(isEducator ? '/educator-home' : '/home')} className="btn-accent">Go back</button>
    </div>
  );
  if (!client || !call) return null;

  return (
    <StreamVideo client={client}>
      <StreamCall call={call}>
        <StreamTheme>
          <LiveUI isEducator={isEducator} onEnd={handleEnd} onLeave={handleLeave} />
        </StreamTheme>
      </StreamCall>
    </StreamVideo>
  );
}

function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <div className="ls-avatar" style={{ width: size, height: size, fontSize: size * 0.35 }}>
      {initials(name)}
    </div>
  );
}

function HostSpotlightLayout() {
  const { useParticipants } = useCallStateHooks();
  const participants = useParticipants();
  const host    = participants.find(p => p.roles?.includes('host')) ?? participants[0];
  const viewers = participants.filter(p => p.sessionId !== host?.sessionId);

  if (!host) return <div className="ls-waiting">Waiting for host…</div>;

  return (
    <div className="ls-spotlight">
      <div className="ls-host-window">
        <ParticipantView participant={host} className="ls-host-video" />
        <div className="ls-host-nametag"><span className="ls-live-dot" />{readableName(host, 'Host')} · HOST</div>
      </div>
      {viewers.length > 0 && (
        <div className="ls-viewers-bar">
          {viewers.map(p => {
            const name = readableName(p, 'Viewer');
            return (
              <div key={p.sessionId} className="ls-viewer-tile">
                <Avatar name={name} size={36} />
                <span className="ls-viewer-name">{name}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LiveUI({ isEducator, onEnd, onLeave }: {
  isEducator: boolean; onEnd: () => void; onLeave: () => void;
}) {
  const call = useCall();
  const navigate = useNavigate();
  const { useCallCallingState, useParticipantCount } = useCallStateHooks();
  const callingState     = useCallCallingState();
  const participantCount = useParticipantCount();
  const [elapsed, setElapsed]         = useState(0);
  const [streamEnded, setStreamEnded] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!call || isEducator) return;
    let done = false;
    const handler = () => {
      if (done) return;
      done = true;
      setStreamEnded(true);
      setTimeout(() => navigate('/home'), 3000);
    };
    call.on('call.ended', handler);
    call.on('call.session_ended', handler);
    return () => { call.off('call.ended', handler); call.off('call.session_ended', handler); };
  }, [call, isEducator, navigate]);

  if (streamEnded) return <div className="ls-ended"><p>Stream has ended</p><span>Redirecting you to home…</span></div>;
  if (callingState === CallingState.LEFT) return null;

  const userName = localStorage.getItem('educatorName') ?? localStorage.getItem('userName') ?? 'User';

  return (
    <div className="ls-root">
      <div className="ls-main">
        <div className="ls-topbar">
          <div className="ls-topbar-left">
            <span className="ls-live-badge">● LIVE</span>
            <span className="ls-stream-title">{call?.state?.custom?.title ?? 'Live Stream'}</span>
            <span className="ls-stream-meta">{participantCount} watching · {fmtTime(elapsed)}</span>
          </div>
          <button onClick={isEducator ? onEnd : onLeave} className={isEducator ? 'ls-end-btn' : 'ls-leave-btn'}>
            {isEducator ? 'End' : 'Leave'}
          </button>
        </div>
        <div className="ls-video"><HostSpotlightLayout /></div>
        <div className="ls-controls"><CallControls onLeave={isEducator ? onEnd : onLeave} /></div>
      </div>
      <ChatPanel callObj={call} userName={userName} />
    </div>
  );
}

function ChatPanel({ callObj, userName }: { callObj: any; userName: string }) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput]       = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!callObj) return;
    const handler = (event: any) => {
      const d = event?.custom ?? event;
      if (d?.type === 'chat-message' && d?.text && d?.userName !== userName) {
        setMessages(prev => [...prev, {
          id: `${Date.now()}-${Math.random()}`, user: d.userName ?? 'User', text: d.text,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }]);
      }
    };
    callObj.on('custom', handler);
    return () => callObj.off('custom', handler);
  }, [callObj, userName]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = () => {
    const text = input.trim();
    if (!text || !callObj) return;
    setInput('');
    setMessages(prev => [...prev, {
      id: `local-${Date.now()}`, user: userName, text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }]);
    callObj.sendCustomEvent({ type: 'chat-message', userName, text }).catch(() => {});
  };

  return (
    <div className="ls-chat">
      <div className="ls-chat-header">Chat</div>
      <div className="ls-chat-messages">
        {messages.length === 0 && <p className="ls-chat-empty">No messages yet. Say hello!</p>}
        {messages.map(msg => (
          <div key={msg.id} className="ls-chat-msg">
            <div className="ls-chat-avatar">{initials(msg.user)}</div>
            <div className="ls-chat-msg-body">
              <div className="ls-chat-msg-meta">
                <span className="ls-chat-msg-user">{msg.user}</span>
                <span className="ls-chat-msg-time">{msg.time}</span>
              </div>
              <p className="ls-chat-msg-text">{msg.text}</p>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="ls-chat-input-row">
        <input
          className="ls-chat-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder="Send a message…"
        />
        <button className="ls-chat-send" onClick={send} disabled={!input.trim()}>Send</button>
      </div>
    </div>
  );
}
