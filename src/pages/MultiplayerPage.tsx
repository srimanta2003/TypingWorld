import React, { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Copy, Play, Users, LogOut } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

interface PlayerState {
  socketId: string;
  displayName: string;
  wpm: number;
  accuracy: number;
  progress: number;
  finished: boolean;
  position: number | null;
}

interface RoomState {
  code: string;
  name: string;
  isPrivate: boolean;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  promptText: string;
  maxPlayers: number;
  countdown: number;
  playerCount: number;
  players: PlayerState[];
}

export const MultiplayerPage: React.FC = () => {
  const { bundle, firebaseUser, showToast } = useApp();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [rooms, setRooms] = useState<RoomState[]>([]);
  const [activeRoom, setActiveRoom] = useState<RoomState | null>(null);
  const [roomName, setRoomName] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const displayName =
    bundle?.profile?.username || firebaseUser?.displayName || `Guest_${Math.floor(100 + Math.random() * 899)}`;

  const displayNameRef = useRef(displayName);
  useEffect(() => {
    displayNameRef.current = displayName;
  }, [displayName]);

  useEffect(() => {
    const s = io({ path: '/socket.io', transports: ['websocket', 'polling'] });
    setSocket(s);

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('rooms:updated', (list: RoomState[]) => setRooms(list));
    s.on('room:joined', (room: RoomState) => {
      setActiveRoom(room);
      setTyped('');
      setError(null);
    });
    s.on('room:state', (room: RoomState) => {
      setActiveRoom(room);
      if (room.status === 'racing') {
        window.setTimeout(() => inputRef.current?.focus(), 60);
      }
    });
    s.on('room:error', (payload: { message: string }) => {
      setError(payload.message);
      showToast(payload.message, 'error');
    });

    return () => {
      s.emit('room:leave');
      s.disconnect();
    };
  }, [showToast]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    socket?.emit('room:create', {
      name: roomName.trim() || undefined,
      isPrivate,
      displayName: displayNameRef.current,
      userId: bundle?.user?.id ?? null,
    });
    setRoomName('');
  };

  const handleJoinByCode = (code: string) => {
    socket?.emit('room:join', {
      code: code.trim().toUpperCase(),
      displayName: displayNameRef.current,
      userId: bundle?.user?.id ?? null,
    });
  };

  const handleMatchmake = () => {
    socket?.emit('room:matchmake', {
      displayName: displayNameRef.current,
      userId: bundle?.user?.id ?? null,
    });
  };

  const handleType = (val: string) => {
    if (!activeRoom || activeRoom.status !== 'racing') return;
    setTyped(val);
    socket?.emit('race:progress', { code: activeRoom.code, typed: val });
  };

  const copyCode = async () => {
    if (!activeRoom) return;
    try {
      await navigator.clipboard.writeText(activeRoom.code);
      showToast(`Room code ${activeRoom.code} copied.`, 'success');
    } catch {
      showToast(`Share code: ${activeRoom.code}`, 'info');
    }
  };

  if (activeRoom) {
    return (
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-900/10 dark:border-[#1E2C3E]">
          <div>
            <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">
              Room {activeRoom.code} · {activeRoom.isPrivate ? 'Private' : 'Public'} · {activeRoom.players.length}/{activeRoom.maxPlayers} racers
            </p>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-[#EDF2F7] mt-0.5">{activeRoom.name}</h1>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={copyCode}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Invite Code
            </button>
            {activeRoom.status === 'waiting' && (
              <button
                type="button"
                onClick={() => socket?.emit('room:start', { code: activeRoom.code })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Play className="w-3.5 h-3.5" /> Start Race
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                socket?.emit('room:leave');
                setActiveRoom(null);
                setTyped('');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-red-500 border border-red-500/25 hover:bg-red-500/10 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Leave
            </button>
          </div>
        </div>

        {/* Live Race Lanes */}
        <div className="mt-8 space-y-4">
          {activeRoom.players.map((p) => (
            <div key={p.socketId} className="rounded-xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-4">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="font-semibold text-[#0F172A] dark:text-[#EDF2F7]">
                  {p.position ? `#${p.position} ` : ''}
                  {p.displayName}
                  {p.socketId === socket?.id ? ' (You)' : ''}
                </span>
                <span className="font-mono tabular-nums text-xs text-[#475569] dark:text-[#8B9EB3]">
                  {p.wpm} WPM · {p.accuracy}% acc · {p.progress}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-150 rounded-full"
                  style={{ width: `${p.progress}%`, backgroundColor: 'var(--accent)' }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Race Typing Area */}
        <div
          onClick={() => inputRef.current?.focus()}
          className="mt-8 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6 sm:p-8 cursor-text"
        >
          {activeRoom.status === 'waiting' && (
            <p className="text-center text-sm text-[#475569] dark:text-[#8B9EB3] py-6">
              Waiting for racers. Click <strong>Start Race</strong> when ready.
            </p>
          )}
          {activeRoom.status === 'countdown' && (
            <div className="text-center py-6">
              <p className="text-xs text-[#475569] dark:text-[#8B9EB3]">Race starts in</p>
              <p className="text-6xl font-mono font-bold tabular-nums text-[var(--accent-text)] mt-1">{activeRoom.countdown}</p>
            </div>
          )}
          {(activeRoom.status === 'racing' || activeRoom.status === 'finished') && (
            <>
              <input
                ref={inputRef}
                type="text"
                value={typed}
                onChange={(e) => handleType(e.target.value)}
                disabled={activeRoom.status === 'finished'}
                aria-label="Multiplayer race input"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="sr-only"
              />
              <div className="font-mono text-xl leading-[1.7] tracking-wide select-none">
                {activeRoom.promptText.split('').map((ch, i) => {
                  const userCh = typed[i];
                  let cls = 'text-[#475569]/65 dark:text-[#8B9EB3]/55';
                  if (userCh !== undefined) {
                    cls = userCh === ch ? 'text-[#0F172A] dark:text-[#EDF2F7]' : 'text-red-500 underline';
                  }
                  return (
                    <span key={i} className={i === typed.length ? 'bg-[var(--accent)]/30 rounded-[2px]' : cls}>
                      {ch}
                    </span>
                  );
                })}
              </div>
              {activeRoom.status === 'finished' && (
                <p className="mt-5 text-sm font-semibold text-[var(--accent-text)]">
                  Race finished! Server-verified positions are locked above.
                </p>
              )}
            </>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7]">Multiplayer Arena</h1>
          <p className="text-sm text-[#475569] dark:text-[#8B9EB3] mt-1">
            Real-time Socket.IO race rooms with server-verified progress and rankings.
          </p>
        </div>
        <button
          type="button"
          onClick={handleMatchmake}
          disabled={!connected}
          className="px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          Quick Matchmake
        </button>
      </div>

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

      <div className="mt-8 grid lg:grid-cols-3 gap-6">
        {/* Create Room */}
        <form onSubmit={handleCreate} className="rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Create Race Room</h2>
          <div>
            <label htmlFor="room-name" className="block text-xs text-[#475569] dark:text-[#8B9EB3] mb-1">
              Room name
            </label>
            <input
              id="room-name"
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Friday Sprint"
              className="w-full px-3 py-2 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm text-[#0F172A] dark:text-[#EDF2F7]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#475569] dark:text-[#8B9EB3] cursor-pointer">
            <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} className="accent-[var(--accent)]" />
            <span>Private room (invite code only)</span>
          </label>
          <button
            type="submit"
            disabled={!connected}
            className="w-full py-2.5 rounded-lg text-sm font-semibold cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            Create Room
          </button>

          <div className="pt-4 border-t border-slate-900/10 dark:border-[#1E2C3E] space-y-2">
            <label htmlFor="join-code" className="block text-xs text-[#475569] dark:text-[#8B9EB3]">
              Join with invite code
            </label>
            <div className="flex gap-2">
              <input
                id="join-code"
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-900/15 dark:border-[#243449] bg-transparent text-sm font-mono uppercase text-[#0F172A] dark:text-[#EDF2F7]"
              />
              <button
                type="button"
                onClick={() => handleJoinByCode(joinCode)}
                className="px-4 py-2 rounded-lg text-sm font-semibold border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              >
                Join
              </button>
            </div>
          </div>
        </form>

        {/* Active Public Rooms */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#EDF2F7]">Active Public Rooms</h2>
            <span className="text-xs text-[#475569] dark:text-[#8B9EB3]">{connected ? 'Connected' : 'Connecting...'}</span>
          </div>
          {rooms.length === 0 ? (
            <div className="py-14 text-center text-sm text-[#475569] dark:text-[#8B9EB3]">
              <Users className="w-7 h-7 mx-auto mb-2 opacity-60" />
              No open public races right now. Create one or click Quick Matchmake to open a lobby.
            </div>
          ) : (
            <div className="divide-y divide-slate-900/10 dark:divide-[#1E2C3E]">
              {rooms.map((room) => (
                <div key={room.code} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-[#EDF2F7]">{room.name}</p>
                    <p className="text-xs text-[#475569] dark:text-[#8B9EB3] font-mono">
                      Code {room.code} · {room.playerCount}/{room.maxPlayers} players · {room.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={room.status !== 'waiting'}
                    onClick={() => handleJoinByCode(room.code)}
                    className="px-4 py-1.5 rounded-lg text-xs font-semibold border border-slate-900/15 dark:border-[#243449] text-[#0F172A] dark:text-[#EDF2F7] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-40 cursor-pointer"
                  >
                    Join Race
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
