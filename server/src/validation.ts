import { z } from 'zod';

const optionalDigitString = z
  .string()
  .trim()
  .regex(/^\d*$/, 'Must be a non-negative integer')
  .optional();

export const createRoomSchema = z.object({
  refereeName: z.string().trim().max(32, 'Tên trọng tài tối đa 32 ký tự.').optional()
});

export const joinRoomSchema = z.object({
  captainName: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên người chơi.')
    .max(32, 'Tên người chơi tối đa 32 ký tự.')
});

export const watchRoomSchema = z.object({
  spectatorName: z.string().trim().max(32, 'Tên khán giả tối đa 32 ký tự.').optional()
});

export const resumeRoomSchema = z.object({
  token: z.string().trim().min(1, 'Thiếu session token.')
});

export const playerQuerySchema = z
  .object({
    class: z.string().trim().max(512).optional(),
    pos: z.string().trim().max(128).optional(),
    playername: z.string().trim().max(80).optional(),
    minOvr: optionalDigitString,
    maxOvr: optionalDigitString,
    minSalary: optionalDigitString,
    maxSalary: optionalDigitString
  })
  .transform((data) => ({
    cardClass: data.class,
    pos: data.pos,
    playername: data.playername,
    minOvr: data.minOvr,
    maxOvr: data.maxOvr,
    minSalary: data.minSalary,
    maxSalary: data.maxSalary
  }));

export const socketSwapTeamSchema = z.object({
  targetTeamId: z.coerce.number().int().min(1).max(4)
});

export const socketRemovePlayerSchema = z.object({
  playerId: z.string().trim().min(1)
});

export const socketPickPlayerSchema = z.object({
  player: z
    .object({
      id: z.union([z.string(), z.number()]),
      name: z.string().trim().min(1),
      pos: z.string().trim().min(1),
      salary: z.coerce.number().min(0),
      ovr: z.coerce.number().min(0),
      season: z.string().trim().min(1)
    })
    .passthrough()
});

export const socketSetupBanSchema = z
  .object({
    teamAId: z.coerce.number().int().min(1).max(4),
    teamBId: z.coerce.number().int().min(1).max(4)
  })
  .refine((data) => data.teamAId !== data.teamBId, {
    message: 'Cần chọn đúng 2 đội khác nhau!'
  });

export const socketBanPlayerSchema = z.object({
  player: z
    .object({
      id: z.union([z.string(), z.number()])
    })
    .passthrough()
});

export const socketResolveLineupEndSchema = z.object({
  teamId: z.coerce.number().int().min(1).max(4),
  action: z.enum(['resume', 'reset'])
});

export const socketSetFormationSchema = z.object({
  formationId: z.string().trim().min(1).max(16)
});

export const socketSetLineupPlayerSchema = z.object({
  slotId: z.string().trim().min(1).max(32),
  playerId: z.union([z.string(), z.number()]).nullable().optional()
});

export const socketMoveLineupPlayerSchema = z.object({
  sourceSlotId: z.string().trim().min(1).max(32),
  targetSlotId: z.string().trim().min(1).max(32)
});

export function parseAllowedOrigins(
  rawOrigins?: string,
  isProduction = process.env.NODE_ENV === 'production'
): string[] {
  const configured = String(rawOrigins || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (isProduction) {
    return configured.length > 0 ? configured : ['https://fifapicker.onrender.com'];
  }

  const devDefaults = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5000',
    'http://127.0.0.1:5000'
  ];
  return Array.from(new Set([...configured, ...devDefaults]));
}
