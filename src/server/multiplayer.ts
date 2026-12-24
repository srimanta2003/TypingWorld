import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { multiplayerParticipants, multiplayerRooms, userStatistics } from '../db/schema.ts';
import { QUOTES } from '../utils/wordLists.ts';
import { calculateTypingMetrics } from '../utils/typingMath.ts';

interface LivePlayer {
  socketId: string;
  userId: number | null;
  displayName: string;
  wpm: number;
  accuracy: number;
  progress: number;
  correctChars: number;
  totalChars: number;
  finished: boolean;
  position: number | null;
  finishedAtMs: number | null;
}

interface LiveRoom {
  code: string;
  name: string;
  isPrivate: boolean;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  promptText: string;
  maxPlayers: number;
  countdown: number;
  startedAtMs: number | null;
  players: Map<string, LivePlayer>;
  countdownTimer?: NodeJS.Timeout;
  dbRoomId?: number;
}

const rooms = new Map<string, LiveRoom>();

function generateRoomCode(): string {
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function serializeRoom(room: LiveRoom) {
  const players = Array.from(room.players.values())
    .sort((a, b) => {
      if (a.position !== null && b.position !== null) return a.position - b.position;
      if (a.position !== null) return -1;
      if (b.position !== null) return 1;
      return b.progress - a.progress || b.wpm - a.wpm;
    })
    .map((p) => ({
      socketId: p.socketId,
      displayName: p.displayName,
      wpm: p.wpm,
      accuracy: p.accuracy,
      progress: p.progress,
      finished: p.finished,
      position: p.position,
    }));

  return {
    code: room.code,
    name: room.name,
    isPrivate: room.isPrivate,
    status: room.status,
    promptText: room.promptText,
    maxPlayers: room.maxPlayers,
    countdown: room.countdown,
    playerCount: room.players.size,
    players,
  };
}

export function getPublicRoomsList() {
  return Array.from(rooms.values())
    .filter((r) => !r.isPrivate && r.status !== 'finished')
    .map(serializeRoom);
}

export function attachMultiplayerSocket(httpServer: HttpServer) {
  const io = new SocketIOServer(httpServer, {
    cors: { origin: true, credentials: true },
    path: '/socket.io',
  });

  const emitRoomList = () => {
    io.emit('rooms:updated', getPublicRoomsList());
  };

  const leaveCurrentRooms = (socketId: string) => {
    for (const [code, room] of rooms.entries()) {
      if (room.players.has(socketId)) {
        room.players.delete(socketId);
        io.to(code).emit('room:state', serializeRoom(room));
        if (room.players.size === 0) {
          if (room.countdownTimer) clearInterval(room.countdownTimer);
          rooms.delete(code);
        }
      }
    }
    emitRoomList();
  };

  const beginCountdown = (room: LiveRoom) => {
    if (room.status !== 'waiting') return;
    room.status = 'countdown';
    room.countdown = 3;
    io.to(room.code).emit('room:state', serializeRoom(room));
    emitRoomList();

    room.countdownTimer = setInterval(() => {
      room.countdown -= 1;
      if (room.countdown <= 0) {
        if (room.countdownTimer) clearInterval(room.countdownTimer);
        room.status = 'racing';
        room.startedAtMs = Date.now();
        io.to(room.code).emit('room:state', serializeRoom(room));
        emitRoomList();
      } else {
        io.to(room.code).emit('room:state', serializeRoom(room));
      }
    }, 1000);
  };

  io.on('connection', (socket) => {
    socket.emit('rooms:updated', getPublicRoomsList());

    socket.on(
      'room:create',
      async (payload: { name?: string; isPrivate?: boolean; displayName?: string; userId?: number | null }) => {
        leaveCurrentRooms(socket.id);
        const code = generateRoomCode();
        const promptText = QUOTES[Math.floor(Math.random() * QUOTES.length)];
        const name = String(payload?.name || `Room ${code}`).trim().slice(0, 40);
        const isPrivate = Boolean(payload?.isPrivate);
        const displayName = String(payload?.displayName || 'Guest Typist').trim().slice(0, 24) || 'Guest Typist';

        let dbRoomId: number | undefined;
        try {
          const [inserted] = await db
            .insert(multiplayerRooms)
            .values({
              code,
              name,
              isPrivate,
              status: 'waiting',
              promptText,
              maxPlayers: 5,
              createdByUserId: payload?.userId ?? null,
            })
            .returning();
          dbRoomId = inserted?.id;
        } catch (err) {
          console.error('Could not persist multiplayer room:', err);
        }

        const room: LiveRoom = {
          code,
          name,
          isPrivate,
          status: 'waiting',
          promptText,
          maxPlayers: 5,
          countdown: 3,
          startedAtMs: null,
          players: new Map(),
          dbRoomId,
        };
        room.players.set(socket.id, {
          socketId: socket.id,
          userId: payload?.userId ?? null,
          displayName,
          wpm: 0,
          accuracy: 100,
          progress: 0,
          correctChars: 0,
          totalChars: 0,
          finished: false,
          position: null,
          finishedAtMs: null,
        });
        rooms.set(code, room);
        await socket.join(code);
        socket.emit('room:joined', serializeRoom(room));
        emitRoomList();
      },
    );

    socket.on(
      'room:join',
      async (payload: { code: string; displayName?: string; userId?: number | null }) => {
        const code = String(payload?.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          socket.emit('room:error', { message: `Room ${code} was not found.` });
          return;
        }
        if (room.players.size >= room.maxPlayers && !room.players.has(socket.id)) {
          socket.emit('room:error', { message: 'This race room is already full.' });
          return;
        }
        if (room.status === 'racing' || room.status === 'finished') {
          socket.emit('room:error', { message: 'This race has already started.' });
          return;
        }

        leaveCurrentRooms(socket.id);
        const displayName = String(payload?.displayName || 'Guest Typist').trim().slice(0, 24) || 'Guest Typist';
        room.players.set(socket.id, {
          socketId: socket.id,
          userId: payload?.userId ?? null,
          displayName,
          wpm: 0,
          accuracy: 100,
          progress: 0,
          correctChars: 0,
          totalChars: 0,
          finished: false,
          position: null,
          finishedAtMs: null,
        });
        await socket.join(code);
        socket.emit('room:joined', serializeRoom(room));
        io.to(code).emit('room:state', serializeRoom(room));
        emitRoomList();
      },
    );

    socket.on('room:matchmake', async (payload: { displayName?: string; userId?: number | null }) => {
      const openRoom = Array.from(rooms.values()).find(
        (r) => !r.isPrivate && r.status === 'waiting' && r.players.size < r.maxPlayers,
      );
      if (openRoom) {
        leaveCurrentRooms(socket.id);
        const displayName = String(payload?.displayName || 'Guest Typist').trim().slice(0, 24) || 'Guest Typist';
        openRoom.players.set(socket.id, {
          socketId: socket.id,
          userId: payload?.userId ?? null,
          displayName,
          wpm: 0,
          accuracy: 100,
          progress: 0,
          correctChars: 0,
          totalChars: 0,
          finished: false,
          position: null,
          finishedAtMs: null,
        });
        await socket.join(openRoom.code);
        socket.emit('room:joined', serializeRoom(openRoom));
        io.to(openRoom.code).emit('room:state', serializeRoom(openRoom));
        emitRoomList();
      } else {
        const code = generateRoomCode();
        const promptText = QUOTES[Math.floor(Math.random() * QUOTES.length)];
        const displayName = String(payload?.displayName || 'Guest Typist').trim().slice(0, 24) || 'Guest Typist';
        const room: LiveRoom = {
          code,
          name: `Public Sprint ${code}`,
          isPrivate: false,
          status: 'waiting',
          promptText,
          maxPlayers: 5,
          countdown: 3,
          startedAtMs: null,
          players: new Map(),
        };
        room.players.set(socket.id, {
          socketId: socket.id,
          userId: payload?.userId ?? null,
          displayName,
          wpm: 0,
          accuracy: 100,
          progress: 0,
          correctChars: 0,
          totalChars: 0,
          finished: false,
          position: null,
          finishedAtMs: null,
        });
        rooms.set(code, room);
        await socket.join(code);
        socket.emit('room:joined', serializeRoom(room));
        emitRoomList();
      }
    });

    socket.on('room:start', (payload: { code: string }) => {
      const code = String(payload?.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room || !room.players.has(socket.id)) return;
      beginCountdown(room);
    });

    // Server-authoritative typing progress validation
    socket.on('race:progress', async (payload: { code: string; typed: string }) => {
      const code = String(payload?.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room || room.status !== 'racing' || !room.startedAtMs) return;
      const player = room.players.get(socket.id);
      if (!player || player.finished) return;

      const typed = String(payload?.typed || '').slice(0, room.promptText.length + 10);
      let correct = 0;
      for (let i = 0; i < Math.min(typed.length, room.promptText.length); i++) {
        if (typed[i] === room.promptText[i]) correct++;
      }

      const elapsedSeconds = Math.max(0.5, (Date.now() - room.startedAtMs) / 1000);
      const metrics = calculateTypingMetrics(
        { correct, incorrect: typed.length - correct, extra: 0, missed: 0, totalTyped: typed.length },
        elapsedSeconds,
      );

      // Guard against impossible instant pastes (> 260 WPM)
      if (metrics.wpm > 260) {
        return;
      }

      player.correctChars = correct;
      player.totalChars = typed.length;
      player.wpm = metrics.wpm;
      player.accuracy = metrics.accuracy;
      player.progress = Math.min(100, Math.round((correct / room.promptText.length) * 100));

      if (typed === room.promptText || correct >= room.promptText.length) {
        const finishedCount = Array.from(room.players.values()).filter((p) => p.finished).length;
        player.finished = true;
        player.progress = 100;
        player.position = finishedCount + 1;
        player.finishedAtMs = Date.now();

        if (room.dbRoomId) {
          try {
            await db.insert(multiplayerParticipants).values({
              roomId: room.dbRoomId,
              userId: player.userId,
              displayName: player.displayName,
              wpm: player.wpm,
              accuracy: player.accuracy,
              progress: 100,
              position: player.position,
              finishedAt: new Date(),
            });
            if (player.position === 1 && player.userId) {
              const [st] = await db
                .select()
                .from(userStatistics)
                .where(eq(userStatistics.userId, player.userId))
                .limit(1);
              if (st) {
                await db
                  .update(userStatistics)
                  .set({ raceWins: st.raceWins + 1, updatedAt: new Date() })
                  .where(eq(userStatistics.userId, player.userId));
              }
            }
          } catch (err) {
            console.error('Could not save race participant:', err);
          }
        }

        const allDone = Array.from(room.players.values()).every((p) => p.finished);
        if (allDone) {
          room.status = 'finished';
          if (room.dbRoomId) {
            await db
              .update(multiplayerRooms)
              .set({ status: 'finished', finishedAt: new Date() })
              .where(eq(multiplayerRooms.id, room.dbRoomId));
          }
          emitRoomList();
        }
      }

      io.to(code).emit('room:state', serializeRoom(room));
    });

    socket.on('room:leave', () => {
      leaveCurrentRooms(socket.id);
    });

    socket.on('disconnect', () => {
      leaveCurrentRooms(socket.id);
    });
  });

  return io;
}
