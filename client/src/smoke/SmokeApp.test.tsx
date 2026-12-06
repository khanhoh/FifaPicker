import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DraftContextValue } from '../context/DraftContext';
import { DraftPreviewProvider } from '../context/DraftContext';
import RoomLobby from '../components/RoomLobby';
import App from '../App';
import { SMOKE_TEAMS } from './smokeFixtures';

function mockFetchApis() {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.includes('/api/seasons')) {
      return Promise.resolve(
        new Response(JSON.stringify({ success: true, data: [{ id: '26ts', name: '26 TOTS', maxPlus: 8, bonus: 3 }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      );
    }
    if (url.includes('/api/players')) {
      return Promise.resolve(
        new Response(JSON.stringify({ success: true, count: 1, data: [SMOKE_TEAMS[0].startingXI[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })
      );
    }
    return Promise.resolve(
      new Response(JSON.stringify({ success: true, runtime: { mode: 'test' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );
  });
}

describe('Client smoke & gateway rendering', () => {
  it('renders RoomGateway on root path when no session exists', async () => {
    mockFetchApis();
    window.history.replaceState(null, '', '/');
    render(<App />);

    expect(screen.getByText('FC Online Draft')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /TẠO ROOM MỚI/i })).toBeInTheDocument();
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledWith('/api/health', expect.any(Object)));
  });

  it('renders /smoke picker view with fixture players and zero socket calls', async () => {
    mockFetchApis();
    window.history.replaceState(null, '', '/smoke?view=picker&role=team&team=1');
    render(<App />);

    expect(screen.getByText('Smoke preview · Local state')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/SEARCHED PLAYER LIST \(1 players\)/i)).toBeInTheDocument());
  });

  it('renders /smoke pick-error alert dialog for rule violations', async () => {
    mockFetchApis();
    window.history.replaceState(null, '', '/smoke?view=pick-error&role=team&team=1&error=salary');
    render(<App />);

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByText('KHÔNG THỂ PICK')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/SEARCHED PLAYER LIST \(1 players\)/i)).toBeInTheDocument());
  });

  it('renders /smoke lineup view with referee end-request controls', () => {
    mockFetchApis();
    window.history.replaceState(null, '', '/smoke?view=lineup-end-pending&role=referee&team=1');
    render(<App />);

    expect(screen.getByText('Yêu cầu End lineup')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cho tiếp tục' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xếp lại từ đầu' })).toBeInTheDocument();
  });

  it('renders RoomLobby THÊM BOT button for referee with open slots and displays BOT badge', () => {
    const fillBots = vi.fn();
    const baseContext: DraftContextValue = {
      session: {
        token: 'ref-token',
        roomCode: 'BOT123',
        role: 'referee',
        participantId: 'ref-1',
        teamId: null,
        name: 'Trọng tài',
        teamName: null,
        teamCode: null,
        logoUrl: null,
        color: null
      },
      resumeSession: null,
      lobbyState: {
        code: 'BOT123',
        status: 'waiting',
        createdAt: Date.now(),
        referee: { name: 'Trọng tài', connected: true },
        connectedPlayers: 2,
        spectatorCount: 0,
        canStart: false,
        players: [
          { id: 'p1', teamId: 1, code: 'AMT', name: 'Arsenal', teamName: 'Arsenal', logoUrl: '', color: '#EF0107', captainName: 'An', connected: true, isBot: false },
          { id: 'bot-2', teamId: 2, code: 'NK', name: 'Napoli', teamName: 'Napoli', logoUrl: '', color: '#008FD7', captainName: 'Bot NK', connected: true, isBot: true },
          { id: null, teamId: 3, code: 'FFB', name: 'Bayern', teamName: 'Bayern', logoUrl: '', color: '#DC052D', captainName: null, connected: false },
          { id: null, teamId: 4, code: 'TAG', name: 'Tottenham', teamName: 'Tottenham', logoUrl: '', color: '#132257', captainName: null, connected: false }
        ]
      },
      draftState: null,
      banState: null,
      currentUser: { role: 'referee', teamId: null, name: 'Trọng tài' },
      connectionStatus: 'connected',
      forgetResumeSession: () => {},
      clearLocalSession: () => {},
      exitRoom: () => {},
      leaveRoom: () => {},
      startDraft: () => {},
      confirmDraftStart: () => {},
      pauseDraft: () => {},
      resumeDraft: () => {},
      resetDraft: () => {},
      manualNextTurn: () => {},
      swapTeam: () => {},
      randomizeTeams: () => {},
      fillBots,
      destroyRoom: () => {},
      removePlayer: () => {},
      pickPlayer: () => {},
      pickError: null,
      dismissPickError: () => {},
      openBanStage: () => {},
      setupBanPhase: () => {},
      toggleBanPlayer: () => {},
      restartBanSelection: () => {},
      requestLineupEnd: () => {},
      resolveLineupEnd: () => {},
      setLineupFormation: () => {},
      setLineupPlayer: () => {},
      moveLineupPlayer: () => {},
      clearLineup: () => {},
      lockLineup: () => {},
      backendInfo: { mode: 'test' },
      errorMsg: '',
      successMsg: ''
    };

    const { rerender } = render(
      <DraftPreviewProvider value={baseContext}>
        <RoomLobby />
      </DraftPreviewProvider>
    );

    expect(screen.getByText('BOT')).toBeInTheDocument();
    const fillButton = screen.getByRole('button', { name: /THÊM BOT/i });
    expect(fillButton).toBeInTheDocument();
    fireEvent.click(fillButton);
    expect(fillBots).toHaveBeenCalledTimes(1);

    rerender(
      <DraftPreviewProvider
        value={{
          ...baseContext,
          lobbyState: {
            ...baseContext.lobbyState!,
            connectedPlayers: 4,
            canStart: true,
            players: [
              { id: 'p1', teamId: 1, code: 'AMT', name: 'Arsenal', teamName: 'Arsenal', logoUrl: '', color: '#EF0107', captainName: 'An', connected: true, isBot: false },
              { id: 'bot-2', teamId: 2, code: 'NK', name: 'Napoli', teamName: 'Napoli', logoUrl: '', color: '#008FD7', captainName: 'Bot NK', connected: true, isBot: true },
              { id: 'bot-3', teamId: 3, code: 'FFB', name: 'Bayern', teamName: 'Bayern', logoUrl: '', color: '#DC052D', captainName: 'Bot FFB', connected: true, isBot: true },
              { id: 'bot-4', teamId: 4, code: 'TAG', name: 'Tottenham', teamName: 'Tottenham', logoUrl: '', color: '#132257', captainName: 'Bot TAG', connected: true, isBot: true }
            ]
          }
        }}
      >
        <RoomLobby />
      </DraftPreviewProvider>
    );

    expect(screen.queryByRole('button', { name: /THÊM BOT/i })).not.toBeInTheDocument();
    expect(screen.getAllByText('BOT')).toHaveLength(3);
  });
});
