import { Badge } from '../../components/Badge';
import { stageInfo, statusInfo } from '../stages';
import type { Stage, Status } from '../types';

export function StageBadge({ stage }: { stage: Stage }) {
  const info = stageInfo(stage);
  return <Badge colors={info.colors}>{info.label}</Badge>;
}

export function StatusBadge({ status }: { status: Status }) {
  const info = statusInfo(status);
  return <Badge colors={info.colors}>{info.label}</Badge>;
}

export function LateBadge() {
  return <Badge tone="late">Late</Badge>;
}
