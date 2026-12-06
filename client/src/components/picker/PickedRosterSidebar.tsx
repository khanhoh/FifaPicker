import type { DraftTeam, Player } from '../../../../shared/types';
import { TeamLogo } from '../../assets/teamLogos';
import { getPositionTextColor } from './pickerUtils';

function PickedPlayerRow({ player, isSubstitute = false }: { player: Player; isSubstitute?: boolean }) {
  return (
    <div className="grid min-h-14 grid-cols-[34px_38px_minmax(0,1fr)_38px_30px] items-center gap-1.5 rounded-xl border border-slate-800 bg-[#101828] px-2 py-1.5 text-xs">
      <span className={`w-[34px] text-center font-black font-digital ${getPositionTextColor(player.pos)}`}>
        {player.pos}
      </span>

      <span className="flex h-12 w-[38px] items-end justify-center overflow-hidden">
        <img
          src={player.avatarUrl}
          alt=""
          className="h-11 max-w-[38px] object-contain object-bottom drop-shadow"
          onError={(event) => { event.currentTarget.style.display = 'none'; }}
        />
      </span>

      <span className="min-w-0">
        <span className="flex min-w-0 items-center gap-1">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center" title={player.seasonName || player.season}>
            {player.seasonLogoUrl && (
              <img
                src={player.seasonLogoUrl}
                alt={player.seasonName || player.season || 'Mùa thẻ'}
                className="max-h-5 max-w-5 object-contain drop-shadow"
                onError={(event) => { event.currentTarget.style.display = 'none'; }}
              />
            )}
          </span>
          <span
            className={`min-w-0 flex-1 truncate font-black ${isSubstitute ? 'text-slate-300' : 'text-slate-100'}`}
            title={player.name}
          >
            {player.name}
          </span>
          <span className="flex h-4 w-4 shrink-0 items-center justify-center">
            {player.traitIconUrl && (
              <img
                src={player.traitIconUrl}
                alt={player.trait || ''}
                title={player.trait}
                className="max-h-4 max-w-4 object-contain"
                onError={(event) => { event.currentTarget.style.display = 'none'; }}
              />
            )}
          </span>
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-[8px] font-bold leading-none">
          <span className="tracking-[-1px] text-amber-400" title={`Skill ${player.skill || 0}/5`}>
            {Array.from({ length: 5 }, (_, index) => (
              <span key={index} className={index < Number(player.skill || 0) ? 'text-amber-400' : 'text-slate-700'}>★</span>
            ))}
          </span>
          <span className="text-slate-500">{player.baseOvr || player.ovr}</span>
        </span>
      </span>

      <span className={`text-right font-digital font-bold ${isSubstitute ? 'text-amber-400' : 'text-neon-green'}`}>
        {player.ovr}
      </span>
      <span className="flex h-6 min-w-7 items-center justify-center rounded-md bg-slate-800 px-1 text-[10px] font-bold text-slate-400" title="Lương">
        {player.salary}
      </span>
    </div>
  );
}

export default function PickedRosterSidebar({ team }: { team?: DraftTeam }) {
  const myStartingXI = team?.startingXI || [];
  const mySubs = team?.subs || [];
  const mySalaryMain = team?.totalSalaryMain || 0;

  return (
    <div className="w-full xl:w-80 bg-[#0a101d] border border-slate-800 rounded-2xl p-4 shadow-2xl flex flex-col shrink-0">
      <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
        <div className="text-xs font-black tracking-wide text-white">
          PICKED PLAYER LIST ({myStartingXI.length + mySubs.length} players)
        </div>
      </div>

      <div className="p-3 bg-[#101828] rounded-xl border border-slate-800 mb-3 space-y-2">
        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-400">Đội:</span>
          <div className="flex items-center gap-1.5">
            {team && <TeamLogo code={team.code} name={team.name} color={team.color} logoUrl={team.logoUrl} className="w-4 h-4" />}
            <span className="font-extrabold text-neon-cyan">{team?.name}</span>
          </div>
        </div>

        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-400">Người chơi:</span>
          <span className="max-w-44 truncate font-bold text-neon-cyan" title={team?.captainName}>
            {team?.captainName || 'Chưa có người chơi'}
          </span>
        </div>

        <div className="flex justify-between items-center text-xs">
          <span className="text-slate-400">Quỹ lương:</span>
          <span className={`font-bold ${mySalaryMain > 305 ? 'text-red-400' : 'text-neon-green'}`}>
            {mySalaryMain} / 305
          </span>
        </div>

        <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${
              mySalaryMain > 305 ? 'bg-red-500' : 'bg-neon-green'
            }`}
            style={{ width: `${Math.min(100, (mySalaryMain / 305) * 100)}%` }}
          />
        </div>

        <div className="flex justify-between items-center text-xs text-slate-400">
          <span>Chính: <strong className="text-white">{myStartingXI.length}/11</strong></span>
          <span>Dự bị: <strong className="text-white">{mySubs.length}/12</strong></span>
          <span>GK chính: <strong className={team?.mainGkCount === 1 ? 'text-neon-green' : 'text-amber-400'}>{team?.mainGkCount || 0}/1</strong></span>
          <span>GK dự bị: <strong className={team?.subGkCount === 1 ? 'text-neon-green' : 'text-amber-400'}>{team?.subGkCount || 0}/1</strong></span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto max-h-[500px] space-y-1.5 pr-1">
        <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
          Đội hình chính ({myStartingXI.length}/11)
        </div>

        {myStartingXI.length === 0 ? (
          <div className="text-xs text-slate-600 py-3 text-center italic">No players picked yet.</div>
        ) : (
          myStartingXI.map((p, idx) => (
            <PickedPlayerRow key={`${p.id}-${idx}`} player={p} />
          ))
        )}

        {mySubs.length > 0 && (
          <>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pt-2">
              Dự bị ({mySubs.length}/12)
            </div>
            {mySubs.map((p, idx) => (
              <PickedPlayerRow key={`${p.id}-${idx}`} player={p} isSubstitute />
            ))}
          </>
        )}
      </div>
    </div>
  );
}
