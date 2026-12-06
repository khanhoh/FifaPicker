import type { PickedIdentityEntry, Player } from '../../../../shared/types';
import { getPositionAccent, getPositionBadge } from './pickerUtils';

interface PlayerSearchTableProps {
  players: Player[];
  selectedPlayer: Player | null;
  loading: boolean;
  getPickedInfo: (player: Player | null) => Pick<PickedIdentityEntry, 'name' | 'teamName' | 'season'> | null;
  onSelectPlayer: (player: Player) => void;
}

export default function PlayerSearchTable({
  players,
  selectedPlayer,
  loading,
  getPickedInfo,
  onSelectPlayer
}: PlayerSearchTableProps) {
  return (
    <div className="bg-[#0a101d] border border-slate-800 rounded-2xl p-4 shadow-2xl flex flex-col">
      <div className="flex justify-between items-center pb-2.5 border-b border-slate-800 mb-2">
        <span className="text-xs font-black text-slate-300 tracking-wider">
          SEARCHED PLAYER LIST ({players.length} players)
        </span>
        <div className="flex items-center gap-3">
          {loading && (
            <span className="text-xs font-bold text-neon-green animate-pulse">
              Đang tải dữ liệu...
            </span>
          )}
        </div>
      </div>

      <div className="h-[28rem] md:h-[32rem] overflow-auto pr-1.5 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-slate-900">
        <table className="w-full min-w-[980px] text-left text-xs border-collapse">
          <thead className="sticky top-0 bg-[#303640] z-20 shadow-md">
            <tr className="text-slate-300 border-b-2 border-amber-500/70 bg-[#303640]">
              <th className="w-[90px] py-2.5 px-3 font-black text-base">POS</th>
              <th className="py-2.5 px-3 font-black text-base">NAME</th>
              <th className="w-[100px] py-2.5 px-3 font-black text-center">CLUB</th>
              <th className="w-[100px] py-2.5 px-3 font-black text-center">FOOT</th>
              <th className="w-[74px] py-2.5 px-3 font-black text-center">FP</th>
              <th className="w-[82px] py-2.5 px-3 font-black text-center text-amber-400">OVR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/70">
            {players.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-16 text-slate-500">
                  {loading ? 'Đang tải dữ liệu từ FIFAaddict...' : 'Không tìm thấy cầu thủ phù hợp.'}
                </td>
              </tr>
            ) : (
              players.map((p) => {
                const isSelected = selectedPlayer?.id === p.id;
                const pickedInfo = getPickedInfo(p);
                const feet = String(p.weakFoot || '0-0').split('-');

                return (
                  <tr
                    key={p.id}
                    onClick={() => onSelectPlayer(p)}
                    className={`cursor-pointer transition h-[76px] ${
                      isSelected
                        ? 'bg-[#12352e] text-slate-100 font-black shadow-[inset_4px_0_0_#34d399] ring-1 ring-inset ring-emerald-400/50'
                        : pickedInfo
                          ? 'opacity-40 bg-slate-900/60'
                          : 'hover:bg-[#111c2b] text-slate-200'
                    }`}
                  >
                    <td className="py-2 px-3">
                      <span className={`inline-block border-l-[5px] pl-2 text-xl font-black font-digital ${isSelected ? 'border-emerald-400 text-emerald-300' : getPositionAccent(p.pos)}`}>
                        {p.pos}
                      </span>
                    </td>

                    <td className="py-1 px-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={p.avatarUrl}
                          alt={p.name}
                          className="w-16 h-16 object-contain shrink-0 self-end"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            {p.seasonLogoUrl && (
                              <img
                                src={p.seasonLogoUrl}
                                alt={p.seasonName || p.season}
                                title={p.seasonName}
                                className="w-8 h-8 object-contain shrink-0"
                              />
                            )}
                            <span className="text-base font-black truncate">{p.name}</span>
                            {p.traitIconUrl && (
                              <img
                                src={p.traitIconUrl}
                                alt={p.trait || ''}
                                title={p.trait}
                                className="w-8 h-8 object-contain shrink-0 drop-shadow"
                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              />
                            )}
                            {pickedInfo && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-950 text-red-300 border border-red-800 shrink-0">
                                ĐÃ CHỌN: {pickedInfo.teamName}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="tracking-[-2px]" title={`Skill ${p.skill}/5`}>
                              {Array.from({ length: 5 }, (_, index) => (
                                <span key={index} className={index < Number(p.skill) ? 'text-amber-400' : 'text-slate-600'}>★</span>
                              ))}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded font-black ${getPositionBadge(p.pos)}`}>{p.pos}</span>
                            <span className={isSelected ? 'text-slate-300' : 'text-slate-400'}>{p.baseOvr}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-2 px-3 text-center">
                      {p.clubCrestUrl ? (
                        <img
                          src={p.clubCrestUrl}
                          alt={p.clubName || ''}
                          title={p.clubName}
                          className="w-10 h-10 mx-auto object-contain"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                      ) : <span className="text-slate-600">—</span>}
                    </td>

                    <td className="py-2 px-3 text-center">
                      <div className="inline-flex items-center text-sm font-black">
                        {feet.map((value, index) => {
                          const isPreferred = (index === 0 && p.preferredFoot === 'left') || (index === 1 && p.preferredFoot === 'right');
                          return (
                            <span
                              key={index}
                              title={`${index === 0 ? 'Chân trái' : 'Chân phải'}: ${value}${isPreferred ? ' (chân thuận)' : ''}`}
                              className={`w-7 h-9 flex items-center justify-center ${index === 0 ? 'rounded-l-full' : 'rounded-r-full'} ${isPreferred ? 'bg-lime-500 text-slate-950 shadow-[0_0_10px_rgba(132,204,22,0.45)]' : 'bg-slate-600 text-slate-100'}`}
                            >
                              {value}
                            </span>
                          );
                        })}
                      </div>
                    </td>

                    <td className="py-2 px-3 text-center">
                      <span className={`inline-flex w-11 h-11 items-center justify-center rounded-full border-4 font-digital text-lg font-black ${isSelected ? 'border-emerald-400/60 bg-emerald-950 text-emerald-100' : 'border-slate-700 bg-[#17222a] text-slate-100'}`}>
                        {p.salary}
                      </span>
                    </td>

                    <td className={`py-2 px-3 text-center font-digital font-black text-xl ${isSelected ? 'text-amber-300' : 'text-fuchsia-400'}`}>
                      {p.ovr}
                      <div className={`text-[9px] font-sans ${isSelected ? 'text-emerald-200' : 'text-slate-500'}`}>+{p.bonusOvr}</div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
