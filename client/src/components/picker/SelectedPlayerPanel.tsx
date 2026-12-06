import type { PickedIdentityEntry, Player } from '../../../../shared/types';
import EnhancementBadge from '../EnhancementBadge';
import PlayerCard from '../PlayerCard';

interface SelectedPlayerPanelProps {
  selectedPlayer: Player | null;
  pickedInfo: Pick<PickedIdentityEntry, 'name' | 'teamName' | 'season'> | null;
  isCaptain: boolean;
  isMyTurn: boolean;
  currentTeamName?: string;
  onPick: () => void;
}

export default function SelectedPlayerPanel({
  selectedPlayer,
  pickedInfo,
  isCaptain,
  isMyTurn,
  currentTeamName,
  onPick
}: SelectedPlayerPanelProps) {
  return (
    <div className="bg-[#0a101d] border border-slate-800 rounded-2xl p-5 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
      <div className="flex-1 flex flex-col sm:flex-row items-center gap-6 w-full">
        <div className="shrink-0">
          {selectedPlayer ? (
            <PlayerCard player={selectedPlayer} />
          ) : (
            <div className="w-64 h-80 rounded-2xl border-2 border-dashed border-slate-700 bg-slate-900/40 flex items-center justify-center text-xs text-slate-500">
              Chọn cầu thủ để xem thẻ
            </div>
          )}
        </div>

        {selectedPlayer && (
          <div className="flex-1 space-y-4 w-full">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl font-black tracking-tight text-white">
                  {selectedPlayer.name}
                </div>
                <div className="text-xs text-slate-400 font-medium mt-1 flex items-center gap-2">
                  <span>Mùa: <strong className="text-neon-cyan">{selectedPlayer.seasonName}</strong> ({selectedPlayer.season.toUpperCase()})</span>
                  {selectedPlayer.seasonLogoUrl && (
                    <img
                      src={selectedPlayer.seasonLogoUrl}
                      alt={selectedPlayer.seasonName || selectedPlayer.season}
                      className="h-5 max-w-10 object-contain inline"
                    />
                  )}
                </div>
              </div>

              {selectedPlayer.maxPlus && (
                <EnhancementBadge level={selectedPlayer.maxPlus} size="lg" className="ml-3" />
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-[#0d1422] p-3.5 rounded-xl border border-neon-green/60 text-center shadow-sm">
                <div className="text-[10px] text-slate-400 font-bold uppercase">POSITION</div>
                <div className="text-xl font-black text-neon-green mt-0.5">{selectedPlayer.pos}</div>
              </div>

              <div className="bg-[#0d1422] p-3.5 rounded-xl border border-neon-green/60 text-center shadow-sm">
                <div className="text-[10px] text-slate-400 font-bold uppercase">OVR (ĐÃ +BONUS)</div>
                <div className="text-xl font-black font-digital text-amber-400 mt-0.5">
                  {selectedPlayer.ovr} <span className="text-[11px] font-normal text-slate-400">(+{selectedPlayer.bonusOvr})</span>
                </div>
              </div>

              <div className="bg-[#0d1422] p-3.5 rounded-xl border border-neon-green/60 text-center shadow-sm">
                <div className="text-[10px] text-slate-400 font-bold uppercase">SALARY</div>
                <div className="text-xl font-black text-white mt-0.5">{selectedPlayer.salary}</div>
              </div>
            </div>

            <button
              onClick={onPick}
              disabled={!isMyTurn || pickedInfo !== null}
              className={`flex w-full items-center justify-center rounded-xl py-4 text-center text-base font-black uppercase tracking-wider transition ${
                !isCaptain || !isMyTurn
                  ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                  : pickedInfo
                    ? 'bg-red-950 text-red-400 border border-red-800 cursor-not-allowed'
                    : 'bg-neon-green text-slate-950 glow-neon-green hover:bg-emerald-300 active:scale-[0.99]'
              }`}
            >
              {!isCaptain ? (
                <span>CHỈ CAPTAIN ĐỘI MỚI CÓ QUYỀN PICK</span>
              ) : !isMyTurn ? (
                <span>CHƯA TỚI LƯỢT (LƯỢT CỦA {currentTeamName || '...'})</span>
              ) : pickedInfo ? (
                <span>CẦU THỦ ĐÃ ĐƯỢC CHỌN ({pickedInfo.teamName})</span>
              ) : (
                <span>PICK</span>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
