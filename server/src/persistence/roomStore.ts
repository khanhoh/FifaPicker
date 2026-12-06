import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { TeamId } from '../../../shared/types';
import type { SerializedBanState } from '../banEngine';
import type { SerializedDraftState } from '../draftEngine';
import type { RoomRecord } from '../roomManager';

export interface SerializedRoomRecord {
  code: string;
  createdAt: number;
  lastActiveAt: number;
  referee: {
    id: string;
    name: string;
    token: string;
  };
  participants: Array<{
    id: string;
    token: string;
    teamId: TeamId;
    captainName: string;
    isBot?: boolean;
  }>;
  spectators: Array<{
    id: string;
    token: string;
    name: string;
  }>;
  draftState: SerializedDraftState;
  banState: SerializedBanState;
}

export function serializeRoomRecord(room: RoomRecord): SerializedRoomRecord {
  return {
    code: room.code,
    createdAt: room.createdAt,
    lastActiveAt: room.lastActiveAt,
    referee: {
      id: room.referee.id,
      name: room.referee.name,
      token: room.referee.token
    },
    participants: room.participants.map((participant) => ({
      id: participant.id,
      token: participant.token,
      teamId: participant.teamId,
      captainName: participant.captainName,
      isBot: Boolean(participant.isBot)
    })),
    spectators: Array.from(room.spectators.values()).map((spectator) => ({
      id: spectator.id,
      token: spectator.token,
      name: spectator.name
    })),
    draftState: room.draftRoom.serialize(),
    banState: room.banRoom.serialize()
  };
}

export class RoomStore {
  private db: DatabaseSync;

  constructor(dbPath = ':memory:') {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    if (dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
    }
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS rooms (
        code TEXT PRIMARY KEY,
        state_json TEXT NOT NULL,
        last_active_at INTEGER NOT NULL
      );
    `);
  }

  saveRoom(room: RoomRecord): void {
    const serialized = serializeRoomRecord(room);
    const stmt = this.db.prepare(`
      INSERT INTO rooms (code, state_json, last_active_at)
      VALUES (?, ?, ?)
      ON CONFLICT(code) DO UPDATE SET
        state_json = excluded.state_json,
        last_active_at = excluded.last_active_at
    `);
    stmt.run(room.code, JSON.stringify(serialized), room.lastActiveAt);
  }

  deleteRoom(roomCode: string): void {
    const stmt = this.db.prepare('DELETE FROM rooms WHERE code = ?');
    stmt.run(roomCode);
  }

  loadAll(): SerializedRoomRecord[] {
    const stmt = this.db.prepare('SELECT state_json FROM rooms ORDER BY last_active_at DESC');
    const rows = stmt.all() as Array<{ state_json: string }>;
    const parsed: SerializedRoomRecord[] = [];
    for (const row of rows) {
      try {
        parsed.push(JSON.parse(row.state_json) as SerializedRoomRecord);
      } catch (error) {
        console.error('Failed to parse persisted room row:', error);
      }
    }
    return parsed;
  }

  close(): void {
    this.db.close();
  }
}
