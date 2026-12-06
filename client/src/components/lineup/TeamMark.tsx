import type { DraftTeam } from '../../../../shared/types';
import { TeamLogo } from '../../assets/teamLogos';

export default function TeamMark({ team, className = 'w-7 h-7' }: { team?: DraftTeam; className?: string }) {
  if (!team) return null;
  return <TeamLogo code={team.code} name={team.name} color={team.color} logoUrl={team.logoUrl} className={className} />;
}
