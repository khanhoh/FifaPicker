import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { PickedIdentityEntry, Player, SeasonOption } from '../../../shared/types';
import { useDraft } from '../context/DraftContext';
import PickerFiltersPanel from './picker/PickerFiltersPanel';
import PlayerSearchTable from './picker/PlayerSearchTable';
import SelectedPlayerPanel from './picker/SelectedPlayerPanel';
import PickedRosterSidebar from './picker/PickedRosterSidebar';
import { normalizePlayerIdentity, POSITION_GROUPS, type PositionGroupKey } from './picker/pickerUtils';

export default function PlayerSearchPicker() {
  const { draftState, currentUser, pickPlayer, errorMsg, successMsg } = useDraft();

  const [playername, setPlayername] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [seasonSearchText, setSeasonSearchText] = useState('');
  const [selectedPosGroup, setSelectedPosGroup] = useState<PositionGroupKey>('ALL');
  const [selectedDetailPos, setSelectedDetailPos] = useState('ALL');
  const [minOvr, setMinOvr] = useState('');
  const [maxOvr, setMaxOvr] = useState('');
  const [minSalary, setMinSalary] = useState('');
  const [maxSalary, setMaxSalary] = useState('');

  const [seasons, setSeasons] = useState<SeasonOption[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [loading, setLoading] = useState(false);

  const currentTeam = draftState?.currentTeam;
  const isCaptain = currentUser.role === 'team';
  const isMyTurn = Boolean(currentTeam && isCaptain && currentUser.teamId === currentTeam.id && draftState?.status === 'drafting');
  const myTeam = draftState?.teams?.find((t) => t.id === currentUser.teamId) || currentTeam;

  const pickedIdentitiesMap = new Map<string, PickedIdentityEntry>(draftState?.pickedIdentities || []);
  const pickedIds = draftState?.pickedIds || [];

  useEffect(() => {
    fetch('/api/seasons')
      .then((res) => res.json())
      .then((data: { success?: boolean; data?: SeasonOption[] }) => {
        if (data.success && data.data) setSeasons(data.data);
      })
      .catch((err) => console.error('Error fetching seasons:', err));
  }, []);

  const handleSearch = async (overrideName: string | null = null, resetFilters = false) => {
    setLoading(true);
    try {
      const queryName = overrideName !== null ? overrideName : playername;
      const params = new URLSearchParams();
      if (queryName && queryName.trim()) params.append('playername', queryName.trim());
      if (!resetFilters && selectedClass && selectedClass !== 'ALL') params.append('class', selectedClass);

      let posToQuery = '';
      if (!resetFilters && selectedDetailPos && selectedDetailPos !== 'ALL') {
        posToQuery = selectedDetailPos;
      } else if (!resetFilters && selectedPosGroup && selectedPosGroup !== 'ALL') {
        posToQuery = POSITION_GROUPS[selectedPosGroup].join(',');
      }
      if (posToQuery) params.append('pos', posToQuery.toLowerCase());

      if (!resetFilters && minOvr) params.append('minOvr', minOvr);
      if (!resetFilters && maxOvr) params.append('maxOvr', maxOvr);
      if (!resetFilters && minSalary) params.append('minSalary', minSalary);
      if (!resetFilters && maxSalary) params.append('maxSalary', maxSalary);

      const res = await fetch(`/api/players?${params.toString()}`);
      const data = (await res.json()) as { data?: Player[] };
      const list = data.data || [];
      setPlayers(list);

      if (list.length > 0) {
        if (selectedPlayer) {
          const found = list.find((p) => p.id === selectedPlayer.id);
          setSelectedPlayer(found || list[0]);
        } else {
          setSelectedPlayer(list[0]);
        }
      } else {
        setSelectedPlayer(null);
      }
    } catch (err) {
      console.error('Error searching players:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void handleSearch('', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReset = () => {
    setPlayername('');
    setSelectedClass('');
    setSeasonSearchText('');
    setSelectedPosGroup('ALL');
    setSelectedDetailPos('ALL');
    setMinOvr('');
    setMaxOvr('');
    setMinSalary('');
    setMaxSalary('');
    void handleSearch('', true);
  };

  const handlePickClick = () => {
    if (!selectedPlayer) return;
    pickPlayer(selectedPlayer);
  };

  const getPickedInfo = (p: Player | null): Pick<PickedIdentityEntry, 'name' | 'teamName' | 'season'> | null => {
    if (!p) return null;
    const key = normalizePlayerIdentity(p.name);
    const identityMatch = pickedIdentitiesMap.get(key);
    if (identityMatch) return identityMatch;
    if (pickedIds.includes(p.id)) {
      return { name: p.name, teamName: 'Đội khác', season: p.season };
    }
    return null;
  };

  const selectedPlayerPickedInfo = selectedPlayer ? getPickedInfo(selectedPlayer) : null;

  const filteredSeasons = seasons.filter((s) => {
    if (!seasonSearchText.trim()) return true;
    const q = seasonSearchText.trim().toLowerCase();
    return s.id.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
  });

  return (
    <div className="flex-1 flex flex-col xl:flex-row gap-4 p-3 md:p-5 bg-[#060a12] text-white overflow-y-auto min-h-0">
      <PickerFiltersPanel
        playername={playername}
        selectedClass={selectedClass}
        seasonSearchText={seasonSearchText}
        selectedPosGroup={selectedPosGroup}
        selectedDetailPos={selectedDetailPos}
        minOvr={minOvr}
        maxOvr={maxOvr}
        minSalary={minSalary}
        maxSalary={maxSalary}
        filteredSeasons={filteredSeasons}
        onPlayernameChange={setPlayername}
        onSelectedClassChange={setSelectedClass}
        onSeasonSearchTextChange={setSeasonSearchText}
        onPosGroupChange={setSelectedPosGroup}
        onDetailPosChange={setSelectedDetailPos}
        onMinOvrChange={setMinOvr}
        onMaxOvrChange={setMaxOvr}
        onMinSalaryChange={setMinSalary}
        onMaxSalaryChange={setMaxSalary}
        onSearch={() => void handleSearch()}
        onReset={handleReset}
      />

      <div className="flex-1 flex flex-col gap-4 min-w-0">
        {errorMsg && (
          <div className="p-3 bg-red-950/90 border border-red-500 text-red-300 rounded-xl text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="p-3 bg-emerald-950/90 border border-emerald-500 text-emerald-300 rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg">
            <CheckCircle2 className="w-4 h-4 text-neon-green shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <PlayerSearchTable
          players={players}
          selectedPlayer={selectedPlayer}
          loading={loading}
          getPickedInfo={getPickedInfo}
          onSelectPlayer={setSelectedPlayer}
        />

        <SelectedPlayerPanel
          selectedPlayer={selectedPlayer}
          pickedInfo={selectedPlayerPickedInfo}
          isCaptain={isCaptain}
          isMyTurn={isMyTurn}
          currentTeamName={currentTeam?.name}
          onPick={handlePickClick}
        />
      </div>

      <PickedRosterSidebar team={myTeam} />
    </div>
  );
}
