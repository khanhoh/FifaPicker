import cors from 'cors';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { Server } from 'socket.io';
import { BotRunner } from './botRunner';
import { getHandshakeToken, getPlayerSnapshotStore } from './fifaService';
import { registerApiRoutes } from './http/routes';
import { RoomStore } from './persistence/roomStore';
import { DEFAULT_ROOM_IDLE_TTL_MS, RoomManager } from './roomManager';
import { createSocketBroadcasters, registerSocketHandlers, sweepExpiredRooms } from './socket/registerHandlers';
import { parseAllowedOrigins } from './validation';

const SERVER_MODE = 'fixed-teams-room-v2';

export interface AppServerOptions {
  listen?: boolean;
  port?: number;
  botDelayMs?: number;
  cleanupIntervalMs?: number;
  roomIdleTtlMs?: number;
  dbPath?: string;
}

export interface AppServerInstance {
  app: express.Express;
  server: http.Server;
  io: Server;
  roomManager: RoomManager;
  roomStore: RoomStore;
  botRunner: BotRunner;
  close: () => Promise<void>;
}

export function createAppServer(options: AppServerOptions = {}): AppServerInstance {
  const startedAt = new Date().toISOString();
  const instanceId = `${process.pid}-${Date.now().toString(36)}`;
  const allowedOrigins = parseAllowedOrigins(process.env.ALLOWED_ORIGIN);

  const app = express();
  app.set('trust proxy', 1);

  const corsOriginValidator = (
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void
  ) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS'));
  };

  app.use(cors({ origin: corsOriginValidator }));
  app.use(express.json({ limit: '64kb' }));

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: corsOriginValidator, methods: ['GET', 'POST'] }
  });
  const dbPath = options.dbPath
    ?? process.env.DB_PATH
    ?? (options.listen === false ? ':memory:' : path.join(__dirname, '../data/rooms.db'));
  const roomStore = new RoomStore(dbPath);
  const roomManager = new RoomManager({ roomStore });
  const broadcasters = createSocketBroadcasters(io, roomManager);
  const botRunner = new BotRunner({
    roomManager,
    io,
    onBanStateChanged: broadcasters.broadcastBanState,
    delayMs: options.botDelayMs ?? (process.env.BOT_DELAY_MS ? Number(process.env.BOT_DELAY_MS) : undefined)
  });

  if (!getPlayerSnapshotStore().isLoaded() && options.listen !== false) {
    void getHandshakeToken();
  }

  registerApiRoutes(app, {
    roomManager,
    instanceId,
    startedAt,
    mode: SERVER_MODE,
    logosPath: path.join(__dirname, '../../client/public/logos'),
    clientDistPath: path.join(__dirname, '../../client/dist')
  });

  registerSocketHandlers(io, roomManager, botRunner, broadcasters);

  const cleanupIntervalMs = options.cleanupIntervalMs ?? 15 * 60 * 1000;
  const roomIdleTtlMs = options.roomIdleTtlMs ?? DEFAULT_ROOM_IDLE_TTL_MS;
  const cleanupInterval = setInterval(
    () => sweepExpiredRooms(io, roomManager, botRunner, Date.now(), roomIdleTtlMs),
    cleanupIntervalMs
  );
  cleanupInterval.unref();

  const port = options.port ?? (Number(process.env.PORT) || 5000);
  if (options.listen !== false) {
    server.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`❌ Port ${port} đang được một backend khác sử dụng.`);
        console.error(`   Kiểm tra process: ss -ltnp 'sport = :${port}'`);
        process.exitCode = 1;
        return;
      }
      console.error('❌ FIFA Draft Server failed to start:', error);
      process.exitCode = 1;
    });
    server.listen(port, '0.0.0.0', () => {
      console.log(`🚀 FIFA Draft Server running at http://0.0.0.0:${port}`);
      console.log(`🧭 Backend ${SERVER_MODE} | PID ${process.pid} | Instance ${instanceId}`);
    });
  }

  return {
    app,
    server,
    io,
    roomManager,
    roomStore,
    botRunner,
    close: async () => {
      clearInterval(cleanupInterval);
      botRunner.clearAll();
      for (const room of roomManager.rooms.values()) {
        if (room.draftRoom.timerInterval) clearInterval(room.draftRoom.timerInterval);
        room.banRoom.dispose();
      }
      await new Promise<void>((resolve) => io.close(() => resolve()));
      if (server.listening) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
      roomStore.close();
    }
  };
}

if (require.main === module) {
  createAppServer({ listen: true });
}
