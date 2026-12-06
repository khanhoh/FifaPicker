import { useState } from 'react';
import { AlertTriangle, Ban, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import type { LineupEndAction, LineupEndRequest } from '../../../../shared/types';

interface RefereeFinishControlsProps {
  lineupsComplete: boolean;
  endRequests?: LineupEndRequest[];
  onResolveEndRequest: (teamId: number, action: LineupEndAction) => void;
  onRestartBan: () => void;
  onRestartDraft: () => void;
  onEndRoom: () => void;
}

export default function RefereeFinishControls({
  lineupsComplete,
  endRequests = [],
  onResolveEndRequest,
  onRestartBan,
  onRestartDraft,
  onEndRoom
}: RefereeFinishControlsProps) {
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const actions: Record<string, { title: string; detail: string; confirm: string; run: () => void }> = {
    ban: {
      title: lineupsComplete ? 'Chọn lại cặp đấu và Ban lại?' : 'Kết thúc lượt xếp đội hình?',
      detail: 'Đội hình hiện tại được lưu vào lịch sử. Trọng tài sẽ quay về màn chọn hai đội cho lượt tiếp theo.',
      confirm: lineupsComplete ? 'Ban lại' : 'Kết thúc lượt',
      run: onRestartBan
    },
    draft: {
      title: 'Khởi động lại toàn bộ Draft?',
      detail: 'Toàn bộ cầu thủ đã pick, lượt ban và đội hình trong room hiện tại sẽ được xóa.',
      confirm: 'Restart Draft',
      run: onRestartDraft
    },
    end: {
      title: 'Kết thúc và hủy room?',
      detail: 'Tất cả người tham gia sẽ bị ngắt kết nối và room không thể khôi phục.',
      confirm: 'Kết thúc room',
      run: onEndRoom
    }
  };
  const [requestAction, requestedTeamId] = String(pendingAction || '').split(':');
  const endRequest = endRequests.find((request) => String(request.teamId) === requestedTeamId);
  const selected = requestAction === 'resume' && endRequest
    ? {
        title: `Cho ${endRequest.teamCode || endRequest.teamName} tiếp tục xếp?`,
        detail: 'Yêu cầu End sẽ được hủy và đội giữ nguyên các cầu thủ đang xếp.',
        confirm: 'Cho tiếp tục',
        run: () => onResolveEndRequest(endRequest.teamId, 'resume')
      }
    : requestAction === 'reset' && endRequest
      ? {
          title: `Cho ${endRequest.teamCode || endRequest.teamName} xếp lại từ đầu?`,
          detail: 'Chỉ lineup của đội xin End được xóa và mở lại. Lineup đối thủ được giữ nguyên.',
          confirm: 'Xếp lại từ đầu',
          run: () => onResolveEndRequest(endRequest.teamId, 'reset')
        }
      : pendingAction
        ? actions[pendingAction]
        : undefined;

  const confirm = () => {
    selected?.run();
    setPendingAction(null);
  };

  return (
    <>
      <div className="mb-4 rounded-2xl border border-neon-green/40 bg-emerald-950/20 p-4">
        {endRequests.map((request) => (
          <div key={request.teamKey} className="mb-3 rounded-xl border border-red-500/60 bg-red-950/35 p-3">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-black uppercase text-red-300">
                  <AlertTriangle className="h-4 w-4" /> Yêu cầu End lineup
                </div>
                <p className="mt-1 truncate text-xs text-slate-300">
                  {request.teamCode || request.teamName} · {request.captainName || 'Captain'} đang chờ quyết định. Đối thủ vẫn được tiếp tục xếp.
                </p>
              </div>
              <div className="grid shrink-0 grid-cols-2 gap-2">
                <button type="button" onClick={() => setPendingAction(`resume:${request.teamId}`)} className="rounded-lg border border-emerald-500/50 bg-emerald-950/50 px-3 py-2 text-[10px] font-black uppercase text-emerald-300">Cho tiếp tục</button>
                <button type="button" onClick={() => setPendingAction(`reset:${request.teamId}`)} className="rounded-lg border border-amber-500/50 bg-amber-950/50 px-3 py-2 text-[10px] font-black uppercase text-amber-300">Xếp lại từ đầu</button>
              </div>
            </div>
          </div>
        ))}
        <div className="mb-3 text-center text-xs font-black uppercase tracking-widest text-neon-green">
          {lineupsComplete ? 'Hai đội đã xác nhận' : 'Đang xếp đội hình'} · Quyền điều khiển của Trọng tài
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <button type="button" onClick={() => setPendingAction('ban')} className="flex items-center justify-center gap-2 rounded-xl border border-red-500/50 bg-red-950/40 py-3 text-xs font-black uppercase text-red-300 transition hover:bg-red-900/50"><Ban className="h-4 w-4" /> {lineupsComplete ? 'Ban lại' : 'Kết thúc lineup'}</button>
          <button type="button" onClick={() => setPendingAction('draft')} className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/50 bg-amber-950/30 py-3 text-xs font-black uppercase text-amber-300 transition hover:bg-amber-900/40"><RotateCcw className="h-4 w-4" /> Restart Draft</button>
          <button type="button" onClick={() => setPendingAction('end')} className="flex items-center justify-center gap-2 rounded-xl border border-rose-500/50 bg-rose-950/40 py-3 text-xs font-black uppercase text-rose-300 transition hover:bg-rose-900/50"><Trash2 className="h-4 w-4" /> Kết thúc room</button>
        </div>
      </div>
      {selected && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/80 p-4" onMouseDown={() => setPendingAction(null)}>
          <div className="w-full max-w-md rounded-3xl border border-slate-700 bg-[#0b1220] p-6 text-center shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
            <ShieldCheck className="mx-auto h-10 w-10 text-amber-300" />
            <h2 className="mt-3 text-lg font-black uppercase text-white">{selected.title}</h2>
            <p className="mt-2 text-xs leading-5 text-slate-400">{selected.detail}</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setPendingAction(null)} className="rounded-xl border border-slate-700 bg-slate-900 py-3 text-xs font-black uppercase text-slate-300">Hủy</button>
              <button type="button" onClick={confirm} className="rounded-xl bg-red-600 py-3 text-xs font-black uppercase text-white hover:bg-red-500">{selected.confirm}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
