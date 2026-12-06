import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Flag, Lock, RotateCcw, Search, ShieldCheck } from 'lucide-react';
import type { LineupEndRequest, Player, TeamKey } from '../../../shared/types';
import { useDraft } from '../context/DraftContext';
import { FORMATION_GROUPS, getFormationSlots } from '../data/formations';
import { formatFormation, samePlayerId, type DraggedPlayerPayload, type PositionedSlot } from './lineup/lineupUtils';
import PitchCard from './lineup/PitchCard';
import ReadonlyLineupPitch from './lineup/ReadonlyLineupPitch';
import RefereeFinishControls from './lineup/RefereeFinishControls';
import { RosterColumnHeader, RosterRow } from './lineup/RosterRow';
import TeamMark from './lineup/TeamMark';

export default function SquadBuilder() {
  const {
    draftState,
    banState,
    currentUser,
    setLineupFormation,
    setLineupPlayer,
    moveLineupPlayer,
    clearLineup,
    lockLineup,
    requestLineupEnd,
    resolveLineupEnd,
    restartBanSelection,
    resetDraft,
    destroyRoom
  } = useDraft();
  const teams = draftState?.teams || [];
  const teamA = teams.find((team) => team.id === banState?.teamAId) || banState?.teamA;
  const teamB = teams.find((team) => team.id === banState?.teamBId) || banState?.teamB;
  const myTeamKey: TeamKey | null = currentUser.teamId === teamA?.id ? 'teamA' : currentUser.teamId === teamB?.id ? 'teamB' : null;
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [draggedPlayer, setDraggedPlayer] = useState<DraggedPlayerPayload | null>(null);
  const dragPayloadRef = useRef<DraggedPlayerPayload | null>(null);
  const [dragOverSlotId, setDragOverSlotId] = useState<string | null>(null);
  const [showEndConfirm, setShowEndConfirm] = useState(false);

  useEffect(() => {
    setSelectedSlotId(null);
    dragPayloadRef.current = null;
    setDraggedPlayer(null);
    setDragOverSlotId(null);
  }, [banState?.currentGame, banState?.teamAId, banState?.teamBId, myTeamKey]);

  const activeTeamKey: TeamKey = myTeamKey || 'teamA';
  const activeTeam = activeTeamKey === 'teamA' ? teamA : teamB;
  const lineup = banState?.lineups?.[activeTeamKey];
  const bansAgainstTeam = useMemo(
    () => (activeTeamKey === 'teamA'
      ? (banState?.currentBans?.teamB || [])
      : (banState?.currentBans?.teamA || [])),
    [activeTeamKey, banState?.currentBans?.teamA, banState?.currentBans?.teamB]
  );
  const roster = activeTeam ? [...(activeTeam.startingXI || []), ...(activeTeam.subs || [])] : [];
  const bannedIds = useMemo(() => new Set(bansAgainstTeam.map((player) => String(player.id))), [bansAgainstTeam]);
  const selectedIds = useMemo(
    () => new Set(Object.values(lineup?.slots || {}).filter((p): p is Player => Boolean(p)).map((player) => String(player.id))),
    [lineup?.slots]
  );
  const formationSlots = getFormationSlots(lineup?.formation || '4231');
  const compactPitchCards = new Set(formationSlots.map((slot) => slot.y)).size >= 6;
  const playerSlotById = useMemo(() => {
    const entries: Array<[string, string]> = [];
    for (const [slotId, player] of Object.entries(lineup?.slots || {})) {
      if (player) entries.push([String(player.id), slotId]);
    }
    return new Map(entries);
  }, [lineup?.slots]);
  const selectedSlot = formationSlots.find((slot) => slot.id === selectedSlotId) || null;
  const editable = currentUser.role === 'team' && currentUser.teamId === activeTeam?.id && !lineup?.locked && !lineup?.ended;

  const availablePlayers = roster.filter((player) => (
    !bannedIds.has(String(player.id)) && !selectedIds.has(String(player.id))
  ));
  const candidatePlayers = availablePlayers.filter((player) => (
    player.name?.toLowerCase().includes(searchTerm.trim().toLowerCase())
  ));

  const isPlayerCompatibleWithSelectedSlot = (player: Player): boolean => {
    if (!selectedSlot) return false;
    const playerIsGK = String(player.pos).toUpperCase() === 'GK';
    return (selectedSlot.position === 'GK') === playerIsGK;
  };

  const handleChoosePlayer = (player: Player) => {
    if (!editable || !selectedSlotId) return;
    if (!isPlayerCompatibleWithSelectedSlot(player)) return;
    setLineupPlayer(selectedSlotId, player.id);
  };

  const handleDragStart = (event: React.DragEvent<HTMLElement>, player: Player | null | undefined, sourceSlotId: string | null = null) => {
    if (!editable || !player) {
      event.preventDefault();
      return;
    }
    const payload: DraggedPlayerPayload = { playerId: player.id, sourceSlotId };
    dragPayloadRef.current = payload;
    setDraggedPlayer(payload);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('application/x-fifa-lineup', JSON.stringify(payload));
    event.dataTransfer.setData('text/plain', String(player.id));
  };

  const clearDragState = () => {
    dragPayloadRef.current = null;
    setDraggedPlayer(null);
    setDragOverSlotId(null);
  };

  const parseDraggedPayload = (event: React.DragEvent<HTMLElement>): DraggedPlayerPayload | null => {
    if (dragPayloadRef.current) return dragPayloadRef.current;
    if (draggedPlayer) return draggedPlayer;
    const raw = event.dataTransfer.getData('application/x-fifa-lineup');
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<DraggedPlayerPayload>;
      if (parsed && parsed.playerId != null) {
        return { playerId: parsed.playerId, sourceSlotId: parsed.sourceSlotId ?? null };
      }
    } catch {
      return null;
    }
    return null;
  };

  const isValidDrop = (targetSlot: PositionedSlot, activeDrag: DraggedPlayerPayload | null = draggedPlayer): boolean => {
    if (!activeDrag || !lineup) return false;
    const player = roster.find((item) => samePlayerId(item.id, activeDrag.playerId));
    if (!player) return false;
    const playerIsGK = String(player.pos).toUpperCase() === 'GK';
    if ((targetSlot.position === 'GK') !== playerIsGK) return false;

    if (activeDrag.sourceSlotId) {
      const sourceSlot = formationSlots.find((slot) => slot.id === activeDrag.sourceSlotId);
      const targetPlayer = lineup.slots?.[targetSlot.id];
      if (sourceSlot && targetPlayer) {
        const targetPlayerIsGK = String(targetPlayer.pos).toUpperCase() === 'GK';
        if ((sourceSlot.position === 'GK') !== targetPlayerIsGK) return false;
      }
    }
    return true;
  };

  const handleDragOver = (event: React.DragEvent<HTMLElement>, slot: PositionedSlot) => {
    if (!editable) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dragPayloadRef.current || draggedPlayer || event.dataTransfer.types.includes('application/x-fifa-lineup')) {
      setDragOverSlotId(slot.id);
    }
  };

  const handleDragLeave = (event: React.DragEvent<HTMLElement>, slot: PositionedSlot) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    if (dragOverSlotId === slot.id) setDragOverSlotId(null);
  };

  const handleDrop = (event: React.DragEvent<HTMLElement>, slot: PositionedSlot) => {
    event.preventDefault();
    event.stopPropagation();
    const activeDrag = parseDraggedPayload(event);
    if (!editable || !activeDrag) return clearDragState();
    if (!isValidDrop(slot, activeDrag)) return clearDragState();

    if (activeDrag.sourceSlotId) {
      moveLineupPlayer(activeDrag.sourceSlotId, slot.id);
    } else {
      setLineupPlayer(slot.id, activeDrag.playerId);
    }
    setSelectedSlotId(slot.id);
    clearDragState();
  };

  if (!lineup) return null;

  const salaryCap = banState?.lineupSalaryCap || 305;
  const currentSalary = lineup.salary || 0;
  const currentPlayerCount = lineup.playerCount || 0;
  const isComplete = currentPlayerCount === 11 && currentSalary <= salaryCap;
  const observingAfterOwnEnd = Boolean(myTeamKey && (lineup.locked || lineup.ended));
  const endRequests = Object.values(banState?.lineupEndRequests || {}).filter((req): req is LineupEndRequest => Boolean(req));

  if (!myTeamKey || observingAfterOwnEnd) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto bg-[#050811] px-3 py-4 sm:px-5">
        <div className="mx-auto max-w-[1500px]">
          <div className="mb-4 rounded-2xl border border-slate-800 bg-[#0b1220] p-4 text-center shadow-xl">
            <div className="flex items-center justify-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-neon-green"><ShieldCheck className="h-4 w-4" /> Theo dõi hai đội hình song song</div>
            <p className="mt-1 text-xs text-slate-400">
              {lineup.ended
                ? 'Đã gửi yêu cầu End lineup. Đang chờ Trọng tài quyết định; đối thủ vẫn có thể tiếp tục xếp.'
                : lineup.locked
                  ? 'Đội hình của bạn đã khóa. Bạn chỉ có thể theo dõi đối thủ cập nhật theo thời gian thực.'
                  : 'Hai Captain đang xếp đội hình sau Ban. Màn hình cập nhật theo thời gian thực.'}
            </p>
          </div>
          {currentUser.role === 'referee' && banState?.status && ['lineup', 'lineup_complete'].includes(banState.status) && (
            <RefereeFinishControls
              lineupsComplete={banState.status === 'lineup_complete'}
              endRequests={endRequests}
              onResolveEndRequest={resolveLineupEnd}
              onRestartBan={restartBanSelection}
              onRestartDraft={resetDraft}
              onEndRoom={destroyRoom}
            />
          )}
          <div className="grid gap-4 xl:grid-cols-2">
            <ReadonlyLineupPitch team={teamA} lineup={banState?.lineups?.teamA} salaryCap={salaryCap} bansAgainst={banState?.currentBans?.teamB || []} />
            <ReadonlyLineupPitch team={teamB} lineup={banState?.lineups?.teamB} salaryCap={salaryCap} bansAgainst={banState?.currentBans?.teamA || []} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-[#050811] px-3 py-3 sm:px-4 xl:h-[calc(100dvh-64px)] xl:overflow-hidden xl:py-2">
      <div className="mx-auto max-w-[1500px] xl:flex xl:h-full xl:flex-col">
        <div className="mb-2 flex shrink-0 flex-col justify-between gap-2 rounded-2xl border border-slate-800 bg-[#0b1220] p-2.5 shadow-xl xl:flex-row xl:items-center">
          <div>
            <div className="flex items-center gap-2 text-neon-green text-xs font-black tracking-[0.2em] uppercase">
              <ShieldCheck className="w-4 h-4" /> Sau ban • Xếp đội hình thi đấu
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Kéo cầu thủ vào sân hoặc kéo thẻ để đổi vị trí. Vẫn có thể chọn ô rồi bấm cầu thủ. Đủ 11 người, 1 GK và lương không quá {salaryCap}.
            </p>
          </div>
          <div className="flex min-w-0 items-center gap-2 rounded-xl border border-neon-green/50 bg-emerald-950/35 px-3 py-2 shadow-[0_0_14px_rgba(0,255,102,0.12)]">
            <TeamMark team={activeTeam} />
            <span className="min-w-0">
              <span className="block truncate text-xs font-black text-white" title={`${activeTeam?.name || ''} · ${activeTeam?.captainName || ''}`}>
                {activeTeam?.name}<span className="text-neon-cyan"> · {activeTeam?.captainName || 'Chưa có người chơi'}</span>
              </span>
              <span className={`block text-[10px] font-bold ${lineup.locked ? 'text-neon-green' : 'text-slate-400'}`}>
                {lineup.locked ? '✓ Đã khóa đội hình' : 'Đội hình của bạn'}
              </span>
            </span>
          </div>
        </div>

        <div className="grid min-h-0 grid-cols-1 items-start gap-3 xl:flex-1 xl:grid-cols-[minmax(640px,1fr)_320px]">
          <section className="rounded-2xl border border-slate-700 bg-[#101923] p-2.5 shadow-2xl sm:p-3 xl:h-full xl:overflow-hidden">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <TeamMark team={activeTeam} className="w-9 h-9" />
                <div className="min-w-0">
                  <h2 className="font-black uppercase tracking-wide truncate" title={`${activeTeam?.name || ''} · ${activeTeam?.captainName || ''}`}>
                    {activeTeam?.name}<span className="normal-case text-neon-cyan"> · {activeTeam?.captainName || 'Chưa có người chơi'}</span>
                  </h2>
                  <span className="text-[10px] text-slate-400">Game {banState?.currentGame}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="relative flex min-w-[170px] items-center rounded-full border border-slate-700/80 bg-[#101728] shadow-inner transition focus-within:border-emerald-400/80 focus-within:ring-1 focus-within:ring-emerald-400/40">
                  <span className="pl-3.5 text-[10px] font-black uppercase text-slate-500">Sơ đồ</span>
                  <select
                    value={lineup.formation}
                    disabled={!editable}
                    onChange={(event) => { setSelectedSlotId(null); setLineupFormation(event.target.value); }}
                    className="filter-select min-w-0 flex-1 appearance-none bg-transparent py-2 pl-2 pr-9 text-xs font-black text-amber-300 outline-none disabled:opacity-70"
                  >
                    {FORMATION_GROUPS.map((group) => (
                      <optgroup key={group.label} label={group.label} className="bg-slate-900 text-slate-300">
                        {group.ids.map((id) => <option key={id} value={id}>{formatFormation(id)}</option>)}
                      </optgroup>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-slate-400" />
                </label>
                <div className={`rounded-lg border px-3 py-1 text-center ${currentSalary > salaryCap ? 'border-red-500 bg-red-950' : 'border-amber-500/70 bg-amber-950/40'}`}>
                  <div className="text-[9px] uppercase font-black text-slate-400">Lương</div>
                  <div className="font-digital font-black text-amber-300">{currentSalary}<span className="text-slate-500">/{salaryCap}</span></div>
                </div>
                <div className="rounded-lg border border-neon-green/50 bg-emerald-950/40 px-3 py-1 text-center">
                  <div className="text-[9px] uppercase font-black text-slate-400">Cầu thủ</div>
                  <div className="font-digital font-black text-neon-green">{currentPlayerCount}<span className="text-slate-500">/11</span></div>
                </div>
              </div>
            </div>

            <div className="relative mx-auto h-[560px] w-full max-w-[620px] overflow-hidden rounded-xl border-4 border-[#76a63b] bg-[linear-gradient(90deg,rgba(255,255,255,0.025)_50%,transparent_50%),linear-gradient(#416d23,#31571a)] bg-[length:25%_100%,100%_100%] shadow-[inset_0_0_70px_rgba(0,0,0,0.35)] sm:h-[620px] sm:max-w-[680px] xl:h-[clamp(500px,calc(100dvh-250px),650px)]">
              <div className="absolute inset-[2%] border-2 border-white/25 pointer-events-none" />
              <div className="absolute left-1/2 top-[2%] bottom-[2%] border-l-2 border-white/20 pointer-events-none" />
              <div className="absolute left-1/2 top-1/2 w-28 h-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/20 pointer-events-none" />
              <div className="absolute left-1/2 top-[2%] w-[44%] h-[17%] -translate-x-1/2 border-x-2 border-b-2 border-white/20 pointer-events-none" />
              <div className="absolute left-1/2 bottom-[2%] w-[44%] h-[17%] -translate-x-1/2 border-x-2 border-t-2 border-white/20 pointer-events-none" />
              {formationSlots.map((slot) => (
                <PitchCard
                  key={slot.id}
                  slot={slot}
                  player={lineup.slots?.[slot.id]}
                  compact={compactPitchCards}
                  active={selectedSlotId === slot.id}
                  editable={editable}
                  isDragging={draggedPlayer?.sourceSlotId === slot.id}
                  dropState={dragOverSlotId === slot.id ? (isValidDrop(slot) ? 'valid' : 'invalid') : null}
                  onSelect={() => editable && setSelectedSlotId(slot.id)}
                  onDragStart={(event) => handleDragStart(event, lineup.slots?.[slot.id], slot.id)}
                  onDragEnd={clearDragState}
                  onDragEnter={(event) => handleDragOver(event, slot)}
                  onDragOver={(event) => handleDragOver(event, slot)}
                  onDragLeave={(event) => handleDragLeave(event, slot)}
                  onDrop={(event) => handleDrop(event, slot)}
                />
              ))}
              {lineup.locked && (
                <div className="absolute inset-0 z-30 grid place-items-center bg-black/35 pointer-events-none">
                  <div className="rounded-2xl border-2 border-neon-green bg-slate-950/95 px-7 py-4 text-center shadow-[0_0_30px_rgba(0,255,102,0.55)]">
                    <Check className="mx-auto w-8 h-8 text-neon-green" />
                    <div className="mt-1 text-sm font-black text-neon-green uppercase tracking-widest">Đã khóa đội hình</div>
                  </div>
                </div>
              )}
            </div>
          </section>

          <aside className="flex flex-col rounded-2xl border border-slate-700 bg-[#0d1623] p-2.5 shadow-2xl xl:h-[clamp(565px,calc(100dvh-185px),715px)] xl:overflow-hidden">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-700 pb-2">
              <div>
                <h3 className="text-sm font-black uppercase text-white">Cầu thủ còn lại</h3>
                <p className="text-[10px] text-slate-400">
                  {selectedSlot ? `Đang chọn cho vị trí ${selectedSlot.position}` : editable ? 'Kéo thẻ vào sân hoặc chọn một ô trống' : 'Chế độ xem đội hình'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 font-digital text-[10px] font-black text-slate-300" title="Số cầu thủ chưa xếp và không bị cấm">
                  {availablePlayers.length}
                </span>
                {editable && (
                  <button
                    type="button"
                    onClick={clearLineup}
                    className="p-2 rounded-lg border border-rose-900 bg-rose-950/70 text-rose-300 hover:bg-rose-900"
                    title="Xóa đội hình"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
            <label className="mt-2 flex shrink-0 items-center gap-2 rounded-full border border-slate-700/80 bg-[#101728] px-3 py-1.5 shadow-inner transition focus-within:border-emerald-400/80 focus-within:ring-1 focus-within:ring-emerald-400/40">
              <Search className="w-4 h-4 text-slate-500" />
              <input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Tìm tên cầu thủ..."
                className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-slate-600"
              />
            </label>

            <div className="mt-2 shrink-0">
              <RosterColumnHeader />
            </div>
            <div className="mt-2 grid min-h-0 grid-cols-1 gap-1.5 overflow-y-auto pr-1 xl:flex-1">
              {candidatePlayers.map((player) => (
                <RosterRow
                  key={player.id}
                  player={player}
                  selected={false}
                  clickDisabled={!editable || !selectedSlotId || !isPlayerCompatibleWithSelectedSlot(player)}
                  draggable={editable}
                  isDragging={samePlayerId(draggedPlayer?.playerId, player.id)}
                  onClick={() => handleChoosePlayer(player)}
                  onDragStart={(event) => handleDragStart(event, player, playerSlotById.get(String(player.id)) || null)}
                  onDragEnd={clearDragState}
                />
              ))}
              {candidatePlayers.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-700 p-5 text-center text-xs text-slate-500">
                  Không có cầu thủ phù hợp.
                </div>
              )}
            </div>

            <div className="mt-3 rounded-xl border border-red-900/80 bg-red-950/20 p-2">
              <div className="text-[10px] font-black uppercase text-red-400">Đối phương đã cấm ({bansAgainstTeam.length})</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {bansAgainstTeam.map((player) => (
                  <span key={player.id} className="rounded-full border border-red-800 bg-red-950 px-2 py-1 text-[9px] font-bold text-red-200 line-through">
                    {player.name}
                  </span>
                ))}
              </div>
            </div>

            {editable && (
              <div className="mt-3 grid grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] gap-2">
                <button
                  type="button"
                  onClick={() => setShowEndConfirm(true)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-red-500/60 bg-red-950/50 px-2 py-3 text-xs font-black uppercase tracking-wider text-red-300 transition hover:bg-red-900/60"
                >
                  <Flag className="h-4 w-4" /> End lineup
                </button>
                <button
                  type="button"
                  onClick={lockLineup}
                  disabled={!isComplete}
                  className={`rounded-xl py-3 flex items-center justify-center gap-2 text-xs font-black uppercase tracking-wider transition ${
                    isComplete
                      ? 'bg-neon-green text-slate-950 hover:bg-emerald-300 shadow-[0_0_16px_rgba(0,255,102,0.45)]'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Lock className="w-4 h-4" /> Khóa đội hình thi đấu
                </button>
              </div>
            )}
          </aside>
        </div>
      </div>
      {showEndConfirm && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/80 p-4" onMouseDown={() => setShowEndConfirm(false)}>
          <div className="w-full max-w-md rounded-3xl border border-red-500/60 bg-[#0b1220] p-6 text-center shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
            <Flag className="mx-auto h-10 w-10 text-red-400" />
            <h2 className="mt-3 text-lg font-black uppercase text-white">Xin End lineup?</h2>
            <p className="mt-2 text-xs leading-5 text-slate-400">Đội của bạn sẽ dừng xếp và chuyển sang chế độ xem. Trọng tài nhận thông báo để quyết định cho xếp lại, Ban lại hoặc Restart Draft.</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setShowEndConfirm(false)} className="rounded-xl border border-slate-700 bg-slate-900 py-3 text-xs font-black uppercase text-slate-300">Hủy</button>
              <button type="button" onClick={() => { requestLineupEnd(); setShowEndConfirm(false); }} className="rounded-xl bg-red-600 py-3 text-xs font-black uppercase text-white hover:bg-red-500">Xác nhận End</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
