import { useDraft } from '../context/DraftContext';
import { FCLogo, TeamLogo } from '../assets/teamLogos';
import { Play, Pause, RotateCcw, SkipForward, Tv, UserCheck, Lock, Ban, Wifi, WifiOff, LogOut, ShieldCheck, User, Eye } from 'lucide-react';

export type MainView = 'broadcast' | 'picker' | 'ban';

export interface HeaderProps {
  onOpenRules: () => void;
  currentView: MainView;
  setCurrentView: (view: MainView) => void;
}

export default function Header({ onOpenRules, currentView, setCurrentView }: HeaderProps) {
  const {
    draftState,
    banState,
    currentUser,
    lobbyState,
    connectionStatus,
    startDraft,
    pauseDraft,
    resumeDraft,
    resetDraft,
    manualNextTurn,
    exitRoom
  } = useDraft();

  const currentRound = draftState?.currentRound;
  const currentTeam = draftState?.currentTeam;
  const timeLeft = draftState?.timeLeft ?? 30;
  const isDrafting = draftState?.status === 'drafting';
  const isPaused = draftState?.status === 'paused';
  const isReferee = currentUser.role === 'referee';
  const canAccessBan = Boolean(draftState?.status === 'completed' && banState?.status && banState.status !== 'idle');
  const isMyTurn = Boolean(currentTeam && currentUser.role === 'team' && currentUser.teamId === currentTeam.id);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <header className="bg-[#060a12] border-b border-slate-800/90 px-4 py-2 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-40 shadow-2xl">
      {/* Left: FC Logo & Rules & View Switcher */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <FCLogo className="w-8 h-8 drop-shadow-[0_0_8px_rgba(0,255,102,0.6)]" />
        </div>

        <button
          onClick={onOpenRules}
          className="px-3.5 py-1 bg-fifa-card hover:bg-fifa-panel border border-neon-green/50 text-neon-green rounded-lg text-xs font-black tracking-wider transition"
        >
          RULES
        </button>

        <div className="flex bg-[#0b1220] border border-slate-700/80 rounded-lg p-0.5 text-xs font-semibold">
          <button
            onClick={() => setCurrentView('broadcast')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition ${
              currentView === 'broadcast'
                ? 'bg-neon-green text-slate-950 font-black shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Tv className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Tổng Quan</span>
          </button>
          <button
            onClick={() => setCurrentView('picker')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition ${
              currentView === 'picker'
                ? 'bg-neon-green text-slate-950 font-black shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Chọn Thẻ</span>
          </button>
          {canAccessBan && (
            <button
              onClick={() => setCurrentView('ban')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition ${
                currentView === 'ban'
                  ? 'bg-red-600 text-white font-black shadow-[0_0_10px_rgba(239,68,68,0.5)]'
                  : 'text-slate-400 hover:text-red-400'
              }`}
            >
              <Ban className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Cấm Cầu Thủ</span>
            </button>
          )}
        </div>
      </div>

      {/* Center: Digital Neon Timer & Turn Banner */}
      {!canAccessBan && draftState?.status !== 'ready' && (
        <div className="flex items-center gap-3">
          <div
            className={`flex items-center justify-center px-4 py-0.5 rounded-xl font-digital text-2xl md:text-3xl font-black tracking-widest border transition ${
              isPaused
                ? 'border-amber-500 bg-amber-950/40 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.4)]'
                : timeLeft <= 10 && isDrafting
                  ? 'border-red-500 bg-red-950/40 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.5)] animate-pulse'
                  : 'border-neon-green bg-black text-neon-green glow-neon-green shadow-[0_0_15px_rgba(0,255,102,0.5)]'
            }`}
          >
            {formatTime(timeLeft)}
          </div>

          {isDrafting && (
            <div
              className={`px-3.5 py-1 rounded-full font-black text-xs flex items-center gap-2 uppercase tracking-wider border ${
                isMyTurn
                  ? 'bg-neon-green text-slate-950 border-neon-green shadow-[0_0_12px_rgba(0,255,102,0.45)]'
                  : 'bg-black text-neon-green border-neon-green/60'
              }`}
            >
              {isMyTurn ? (
                <span>YOUR TURN!</span>
              ) : (
                <span className="flex items-center gap-1.5">
                  {currentTeam && <TeamLogo code={currentTeam.code} name={currentTeam.name} color={currentTeam.color} logoUrl={currentTeam.logoUrl} className="w-4 h-4" />}
                  <span>{currentTeam?.name}</span>
                </span>
              )}
              <span className="text-[10px] px-1.5 py-0.2 bg-slate-900 text-neon-cyan rounded">
                Pick {(draftState?.picksInCurrentTurn ?? 0) + 1}/{draftState?.neededPicks}
              </span>
            </div>
          )}

          {isPaused && (
            <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-950/90 border border-amber-400 text-amber-300 rounded-full text-xs font-black">
              <Pause className="w-3 h-3 fill-current" /> PAUSED
            </div>
          )}

          {currentRound && (
            <div className="px-3.5 py-1 bg-black border border-neon-green/60 rounded-full text-xs font-black text-neon-green">
              {currentRound.phase === 'MAIN' ? 'S1' : 'S2'} / {currentRound.label} ROUND
            </div>
          )}
        </div>
      )}

      {/* Right: User Login & Referee Controls */}
      <div className="flex items-center gap-2">
        <div className="hidden items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0e1626] px-3 py-1.5 text-xs font-bold text-slate-200 shadow sm:flex">
          {connectionStatus === 'connected' ? <Wifi className="h-3.5 w-3.5 text-neon-green" /> : <WifiOff className="h-3.5 w-3.5 text-amber-400" />}
          <span className="font-digital tracking-wider text-neon-green">{lobbyState?.code}</span>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-fifa-card px-3 py-1.5 text-xs font-bold text-slate-200">
          {isReferee ? (
            <span className="text-amber-400 font-extrabold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> TRỌNG TÀI
            </span>
          ) : currentUser.role === 'team' ? (
            <span className="text-neon-cyan font-extrabold flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" /> {currentUser.name}
            </span>
          ) : (
            <span className="text-slate-400 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" /> KHÁN GIẢ
            </span>
          )}
        </div>

        {isReferee && draftState && ['waiting', 'drafting', 'paused'].includes(draftState.status) ? (
          <div className="flex items-center gap-1 bg-[#0b1220] p-1 rounded-xl border border-slate-700 shadow">
            {!isDrafting && !isPaused ? (
              <button
                onClick={startDraft}
                title="Trọng tài: Bắt đầu Draft"
                className="px-2.5 py-1 bg-neon-green hover:bg-emerald-400 text-slate-950 rounded-lg font-black text-xs flex items-center gap-1 transition shadow"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950" /> BẮT ĐẦU
              </button>
            ) : isDrafting ? (
              <button
                onClick={pauseDraft}
                title="Trọng tài: Tạm dừng"
                className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-slate-950 rounded-lg font-black text-xs flex items-center gap-1 transition shadow"
              >
                <Pause className="w-3.5 h-3.5 fill-slate-950" /> PAUSE
              </button>
            ) : (
              <button
                onClick={resumeDraft}
                title="Trọng tài: Tiếp tục"
                className="px-2.5 py-1 bg-neon-green hover:bg-emerald-400 text-slate-950 rounded-lg font-black text-xs flex items-center gap-1 transition shadow"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950" /> TIẾP TỤC
              </button>
            )}

            <button
              onClick={manualNextTurn}
              title="Trọng tài: Bỏ qua / Chuyển lượt"
              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={resetDraft}
              title="Trọng tài: Đặt lại Draft"
              className="p-1.5 bg-rose-950 hover:bg-rose-900 border border-rose-800 text-rose-300 rounded-lg transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : !isReferee ? (
          <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium px-2 py-1 bg-slate-900/60 rounded-lg border border-slate-800">
            <Lock className="w-3 h-3 text-slate-500" />
            Quyền Trọng Tài
          </div>
        ) : null}

        <button
          type="button"
          onClick={exitRoom}
          title="Thoát tạm thời — giữ nguyên vị trí và dữ liệu để vào lại"
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-black text-slate-400 transition hover:border-amber-700 hover:bg-amber-950/40 hover:text-amber-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">THOÁT</span>
        </button>
      </div>
    </header>
  );
}
