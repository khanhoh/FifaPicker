import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import { getAllSeasons } from '../excelParser';
import { getPlayerSnapshotStore, searchPlayers } from '../fifaService';
import type { RoomManager } from '../roomManager';
import { getFallbackPresentation, getSeasonMetadataMaps, seasonTagToAssetCode } from '../seasonMetadata';
import {
  createRoomSchema,
  joinRoomSchema,
  playerQuerySchema,
  resumeRoomSchema,
  watchRoomSchema
} from '../validation';

export interface ApiRoutesDeps {
  roomManager: RoomManager;
  instanceId: string;
  startedAt: string;
  mode: string;
  logosPath: string;
  clientDistPath: string;
}

function sendApiError(res: Response, status: number, message: string) {
  return res.status(status).json({ success: false, message });
}

export function registerApiRoutes(
  app: express.Express,
  { roomManager, instanceId, startedAt, mode, logosPath, clientDistPath }: ApiRoutesDeps
): void {
  const roomMutationLimiter = rateLimit({
    windowMs: 60_000,
    limit: 40,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Quá nhiều yêu cầu phòng. Vui lòng thử lại sau ít giây.' }
  });

  const playerSearchLimiter = rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message: 'Quá nhiều lượt tìm kiếm. Vui lòng thử lại sau ít giây.' }
  });

  app.use('/logos', express.static(logosPath));
  if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    const snapshot = getPlayerSnapshotStore();
    res.json({
      success: true,
      service: 'fifa-picker-server',
      runtime: {
        instanceId,
        processId: process.pid,
        startedAt,
        mode,
        roomCount: roomManager.rooms.size,
        playerSnapshotLoaded: snapshot.isLoaded(),
        playerSnapshotCount: snapshot.size()
      }
    });
  });

  app.post('/api/rooms', roomMutationLimiter, (req: Request, res: Response) => {
    const parsed = createRoomSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return sendApiError(res, 400, parsed.error.issues[0]?.message || 'Dữ liệu tạo room không hợp lệ.');
    }
    try {
      const result = roomManager.createRoom({ refereeName: parsed.data.refereeName });
      return res.status(201).json({ success: true, ...result });
    } catch (error) {
      return sendApiError(res, 500, error instanceof Error ? error.message : 'Không thể tạo room.');
    }
  });

  app.get('/api/rooms/:roomCode', (req: Request, res: Response) => {
    const room = roomManager.getRoom(req.params.roomCode);
    if (!room) return sendApiError(res, 404, 'Không tìm thấy room.');
    return res.json({ success: true, room: roomManager.getPublicRoom(room) });
  });

  app.post('/api/rooms/:roomCode/join', roomMutationLimiter, (req: Request, res: Response) => {
    const parsed = joinRoomSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return sendApiError(res, 400, parsed.error.issues[0]?.message || 'Tên người chơi không hợp lệ.');
    }
    const result = roomManager.joinRoom({
      roomCode: req.params.roomCode,
      captainName: parsed.data.captainName
    });
    if (!result.valid) return sendApiError(res, 400, result.error);
    return res.status(201).json({ success: true, room: result.room, session: result.session });
  });

  app.post('/api/rooms/:roomCode/watch', roomMutationLimiter, (req: Request, res: Response) => {
    const parsed = watchRoomSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return sendApiError(res, 400, parsed.error.issues[0]?.message || 'Tên khán giả không hợp lệ.');
    }
    const result = roomManager.watchRoom({
      roomCode: req.params.roomCode,
      spectatorName: parsed.data.spectatorName
    });
    if (!result.valid) return sendApiError(res, 400, result.error);
    return res.status(201).json({ success: true, room: result.room, session: result.session });
  });

  app.post('/api/rooms/:roomCode/resume', roomMutationLimiter, (req: Request, res: Response) => {
    const parsed = resumeRoomSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return sendApiError(res, 400, parsed.error.issues[0]?.message || 'Thiếu token.');
    }
    const result = roomManager.resumeRoom({
      roomCode: req.params.roomCode,
      token: parsed.data.token
    });
    if (!result.valid) return sendApiError(res, 401, result.error);
    return res.json({ success: true, room: result.room, session: result.session });
  });

  app.get('/api/seasons', async (_req: Request, res: Response) => {
    const metadata = await getSeasonMetadataMaps();
    const seasons = getAllSeasons().map((season) => {
      const official = metadata.byAssetCode.get(seasonTagToAssetCode(season.id)) || getFallbackPresentation(season.id);
      return {
        ...season,
        name: official.className,
        seasonId: official.seasonId,
        seasonLogoUrl: official.seasonImg,
        cardBackgroundUrl: official.cardBackgroundUrl
      };
    });
    res.json({ success: true, data: seasons });
  });

  app.get('/api/players', playerSearchLimiter, async (req: Request, res: Response) => {
    const parsed = playerQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendApiError(res, 400, parsed.error.issues[0]?.message || 'Tham số tìm kiếm không hợp lệ.');
    }
    try {
      const players = await searchPlayers(parsed.data);
      return res.json({ success: true, count: players.length, data: players });
    } catch (error) {
      return res.status(500).json({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  if (fs.existsSync(clientDistPath)) {
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.url.startsWith('/api') || req.url.startsWith('/socket.io')) return next();
      return res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }
}
