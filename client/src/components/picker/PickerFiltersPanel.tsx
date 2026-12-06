import { ChevronDown, RotateCcw, Search } from 'lucide-react';
import type { SeasonOption } from '../../../../shared/types';
import { DETAILED_POSITIONS, POSITION_TABS, type PositionGroupKey } from './pickerUtils';

interface PickerFiltersPanelProps {
  playername: string;
  selectedClass: string;
  seasonSearchText: string;
  selectedPosGroup: PositionGroupKey;
  selectedDetailPos: string;
  minOvr: string;
  maxOvr: string;
  minSalary: string;
  maxSalary: string;
  filteredSeasons: SeasonOption[];
  onPlayernameChange: (value: string) => void;
  onSelectedClassChange: (value: string) => void;
  onSeasonSearchTextChange: (value: string) => void;
  onPosGroupChange: (group: PositionGroupKey) => void;
  onDetailPosChange: (pos: string) => void;
  onMinOvrChange: (value: string) => void;
  onMaxOvrChange: (value: string) => void;
  onMinSalaryChange: (value: string) => void;
  onMaxSalaryChange: (value: string) => void;
  onSearch: () => void;
  onReset: () => void;
}

export default function PickerFiltersPanel({
  playername,
  selectedClass,
  seasonSearchText,
  selectedPosGroup,
  selectedDetailPos,
  minOvr,
  maxOvr,
  minSalary,
  maxSalary,
  filteredSeasons,
  onPlayernameChange,
  onSelectedClassChange,
  onSeasonSearchTextChange,
  onPosGroupChange,
  onDetailPosChange,
  onMinOvrChange,
  onMaxOvrChange,
  onMinSalaryChange,
  onMaxSalaryChange,
  onSearch,
  onReset
}: PickerFiltersPanelProps) {
  return (
    <div className="w-full xl:w-80 bg-[#0a101d] border border-slate-800 rounded-2xl p-4 flex flex-col gap-3.5 shadow-2xl shrink-0">
      <div className="relative">
        <input
          type="text"
          placeholder="Tìm theo tên cầu thủ..."
          value={playername}
          onChange={(e) => onPlayernameChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onSearch()}
          className="w-full bg-[#101728] border border-slate-700/90 rounded-full pl-4 pr-10 py-2.5 text-xs font-semibold text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-neon-green shadow-inner"
        />
        <button
          onClick={onSearch}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-neon-green"
        >
          <Search className="w-4 h-4" />
        </button>
      </div>

      <div>
        <div className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-1.5 flex justify-between items-center">
          <span>CLASS ({filteredSeasons.length})</span>
          {selectedClass && (
            <span className="text-neon-green font-bold text-xs uppercase">
              {selectedClass}
            </span>
          )}
        </div>

        <div className="mb-2">
          <input
            type="text"
            placeholder="Lọc mùa thẻ (26ty, icon, bdo)..."
            value={seasonSearchText}
            onChange={(e) => onSeasonSearchTextChange(e.target.value)}
            className="w-full bg-[#101728] border border-slate-800 rounded-lg px-2.5 py-1 text-[11px] text-slate-300 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-neon-green"
          />
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-8 xl:grid-cols-6 gap-1.5 max-h-36 overflow-y-auto pr-1">
          <button
            onClick={() => onSelectedClassChange('')}
            className={`w-11 h-10 rounded-xl flex items-center justify-center text-[10px] font-black border transition ${
              !selectedClass
                ? 'border-neon-green bg-emerald-950 text-neon-green glow-neon-green shadow-[0_0_10px_rgba(0,255,102,0.4)]'
                : 'border-slate-700 bg-slate-900/80 text-slate-400 hover:border-slate-500'
            }`}
          >
            ALL
          </button>

          {filteredSeasons.map((s) => {
            const isSelected = selectedClass === s.id;
            return (
              <button
                key={s.id}
                onClick={() => onSelectedClassChange(s.id === selectedClass ? '' : s.id)}
                title={`${s.name} (Max +${s.maxPlus} | Bonus +${s.bonus})`}
                className={`w-11 h-10 rounded-xl flex items-center justify-center p-1 text-[9px] font-extrabold border uppercase tracking-tighter transition relative ${
                  isSelected
                    ? 'border-neon-green bg-emerald-950 text-neon-green glow-neon-green scale-105 shadow-[0_0_10px_rgba(0,255,102,0.5)]'
                    : 'border-slate-800 bg-[#101828] text-slate-300 hover:border-slate-600'
                }`}
              >
                {s.seasonLogoUrl ? (
                  <img
                    src={s.seasonLogoUrl}
                    alt={s.name}
                    className="max-w-9 max-h-7 object-contain drop-shadow"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                ) : s.id.slice(0, 4)}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-1.5">
          POSITION
        </div>
        <div className="grid grid-cols-5 gap-1 mb-2">
          {POSITION_TABS.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                onPosGroupChange(p.id);
                onDetailPosChange('ALL');
              }}
              className={`py-1.5 rounded-full text-xs font-black transition border ${
                selectedPosGroup === p.id
                  ? 'border-neon-green bg-slate-800 text-neon-green shadow-sm'
                  : `border-slate-800 bg-[#101828] ${p.color} opacity-75 hover:opacity-100`
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <select
            value={selectedDetailPos}
            onChange={(e) => onDetailPosChange(e.target.value)}
            className="filter-select w-full appearance-none bg-[#101728] border border-slate-700/80 rounded-full pl-3.5 pr-10 py-2 text-xs font-semibold text-slate-300 shadow-inner focus:outline-none focus:border-emerald-400/80 focus:ring-1 focus:ring-emerald-400/40"
          >
            {DETAILED_POSITIONS.map((pos) => (
              <option key={pos} value={pos}>
                {pos === 'ALL' ? 'Tất cả vị trí chi tiết' : pos}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        </div>
      </div>

      <div>
        <div className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-1.5">
          OVR
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="MIN"
            value={minOvr}
            onChange={(e) => onMinOvrChange(e.target.value)}
            className="filter-number-input w-full bg-[#101728] border border-slate-700/80 rounded-full px-3 py-1.5 text-xs text-center text-white shadow-inner focus:outline-none focus:border-emerald-400/80 focus:ring-1 focus:ring-emerald-400/40"
          />
          <span className="text-slate-500 font-bold">-</span>
          <input
            type="number"
            placeholder="MAX"
            value={maxOvr}
            onChange={(e) => onMaxOvrChange(e.target.value)}
            className="filter-number-input w-full bg-[#101728] border border-slate-700/80 rounded-full px-3 py-1.5 text-xs text-center text-white shadow-inner focus:outline-none focus:border-emerald-400/80 focus:ring-1 focus:ring-emerald-400/40"
          />
        </div>
      </div>

      <div>
        <div className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-1.5">
          SALARY
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="MIN"
            value={minSalary}
            onChange={(e) => onMinSalaryChange(e.target.value)}
            className="filter-number-input w-full bg-[#101728] border border-slate-700/80 rounded-full px-3 py-1.5 text-xs text-center text-white shadow-inner focus:outline-none focus:border-emerald-400/80 focus:ring-1 focus:ring-emerald-400/40"
          />
          <span className="text-slate-500 font-bold">-</span>
          <input
            type="number"
            placeholder="MAX"
            value={maxSalary}
            onChange={(e) => onMaxSalaryChange(e.target.value)}
            className="filter-number-input w-full bg-[#101728] border border-slate-700/80 rounded-full px-3 py-1.5 text-xs text-center text-white shadow-inner focus:outline-none focus:border-emerald-400/80 focus:ring-1 focus:ring-emerald-400/40"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-800">
        <button
          onClick={onReset}
          className="flex items-center justify-center gap-1.5 py-2.5 bg-[#e11d48] hover:bg-[#be123c] text-white rounded-full text-xs font-black tracking-wider uppercase transition shadow-lg active:scale-95"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          RESET
        </button>
        <button
          onClick={onSearch}
          className="flex items-center justify-center gap-1.5 py-2.5 bg-neon-green hover:bg-emerald-400 text-slate-950 rounded-full text-xs font-black tracking-wider uppercase transition shadow-lg glow-neon-green active:scale-95 shadow-[0_0_15px_rgba(0,255,102,0.5)]"
        >
          <Search className="w-3.5 h-3.5" />
          SEARCH
        </button>
      </div>
    </div>
  );
}
