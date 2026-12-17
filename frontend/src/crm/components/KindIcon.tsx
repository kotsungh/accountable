import { ArrowRightLeft, FileText, Mail, Phone, UserCheck, Users } from 'lucide-react';
import type { ActivityKind } from '../types';

const ICONS = {
  note: FileText,
  call: Phone,
  email: Mail,
  meeting: Users,
  stage_change: ArrowRightLeft,
  status_change: UserCheck,
} as const;

export function KindIcon({ kind, size = 16 }: { kind: ActivityKind; size?: number }) {
  const Icon = ICONS[kind];
  return <Icon size={size} aria-hidden="true" className="kind-icon" />;
}
