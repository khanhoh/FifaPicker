import type { DraftTeam, LineupState, Player } from '../../../../shared/types';
import { getFormationSlots } from '../../data/formations';
import { formatFormation } from './lineupUtils';
import PitchCard from './PitchCard';
import { RosterColumnHeader, RosterRow } from './RosterRow';
import TeamMark from './TeamMark';

interface ReadonlyLineupPitchProps {
  team: DraftTeam | undefined;
  lineup: LineupState | undefined;
  salaryCap: number;
  bansAgainst?: Player[];
}

export default function ReadonlyLineupPitch({
  team,
  lineup,
  salaryCap,
  bansAgainst = []
}: ReadonlyLineupPitchProps) {
  const slots = getFormationSlots(lineup?.formation || '4231');
  const compactPitchCards = new Set(slots.map((slot) => slot.y)).size >= 6;
  const roster = team ? [...(team.startingXI || []), ...(team.subs || [])] : [];
  const selectedIds = new Set(Object.values(lineup?.slots || {}).filter((p): p is Player => Boolean(p)).map((player) => String(player.id)));
  const bannedIds = new Set(bansAgainst.map((player) => String(player.id)));
  const substitutes = roster.filter((player) => !selectedIds.has(String(player.id)) && !bannedIds.has(String(player.id)));

  return (
    <section className="min-w-0 rounded-2xl border border-slate-800 bg-[#0a101d] p-3 shadow-2xl sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <TeamMark team={team} className="h-9 w-9" />
          <div className="min-w-0">
            <h2 className="truncate text-sm font-black uppercase text-white" title={`${team?.name || ''} · ${team?.captainName || ''}`}>
              {team?.name}<span className="normal-case text-neon-cyan"> · {team?.captainName || 'Chưa có người chơi'}</span>
            </h2>
            <div className={`text-[10px] font-bold ${lineup?.ended ? 'text-red-300' : lineup?.locked ? 'text-neon-green' : 'text-amber-300'}`}>
              {lineup?.ended ? '⚑ Đã xin End · chờ Trọng tài' : lineup?.locked ? '✓ Đã xác nhận' : `Đang xếp · ${lineup?.playerCount || 0}/11`}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className="rounded-full border border-slate-700/80 bg-[#101728] px-3 py-1.5 text-[10px] font-black uppercase text-slate-400">
            Sơ đồ <span className="ml-1 text-amber-300">{formatFormation(lineup?.formation)}</span>
          </div>
          <div className="rounded-lg border border-amber-500/50 bg-amber-950/30 px-2.5 py-1 text-center">
            <div className="text-[8px] font-black uppercase text-slate-500">Lương</div>
            <div className="font-digital text-xs font-black text-amber-300">{lineup?.salary || 0}/{salaryCap}</div>
          </div>
        </div>
      </div>
      <div className="relative mx-auto h-[520px] w-full max-w-[580px] overflow-hidden rounded-xl border-4 border-[#76a63b] bg-[linear-gradient(90deg,rgba(255,255,255,0.025)_50%,transparent_50%),linear-gradient(#416d23,#31571a)] bg-[length:25%_100%,100%_100%] shadow-[inset_0_0_60px_rgba(0,0,0,0.35)]">
        <div className="pointer-events-none absolute inset-[2%] border-2 border-white/25" />
        <div className="pointer-events-none absolute bottom-[2%] left-1/2 top-[2%] border-l-2 border-white/20" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/20" />
        {slots.map((slot) => (
          <PitchCard
            key={slot.id}
            slot={slot}
            player={lineup?.slots?.[slot.id]}
            compact={compactPitchCards}
            active={false}
            editable={false}
            isDragging={false}
            dropState={null}
          />
        ))}
      </div>

      <div className="mt-4 border-t border-slate-800 pt-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wide text-white">Dự bị</h3>
            <p className="mt-0.5 text-[10px] text-slate-500">Cầu thủ khả dụng chưa có trong đội hình chính</p>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 font-digital text-[10px] font-black text-slate-300">{substitutes.length}</span>
        </div>
        <RosterColumnHeader />
        <div className="mt-2 grid gap-2">
          {substitutes.map((player) => <RosterRow key={player.id} player={player} readOnly />)}
          {substitutes.length === 0 && <div className="col-span-full rounded-xl border border-dashed border-slate-700 p-4 text-center text-xs text-slate-500">Chưa có cầu thủ dự bị.</div>}
        </div>
      </div>
    </section>
  );
}
