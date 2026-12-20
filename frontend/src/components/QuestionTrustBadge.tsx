import { ShieldCheck, CheckCircle2, Clock } from 'lucide-react';
import { deriveTrustLevel, type QuestionTrustLevel } from '@/lib/question-trust';

const TRUST_STYLE: Record<QuestionTrustLevel, string> = {
  verified: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30',
  approved: 'bg-surface-muted text-foreground border-border-subtle',
  pending: 'bg-surface text-muted-ink border-border-subtle',
};

const TRUST_LABEL: Record<QuestionTrustLevel, string> = {
  verified: 'Verified solution',
  approved: 'Reviewed solution',
  pending: 'Pending review',
};

const TRUST_ICON: Record<QuestionTrustLevel, typeof ShieldCheck> = {
  verified: ShieldCheck,
  approved: CheckCircle2,
  pending: Clock,
};

interface QuestionTrustBadgeProps {
  status: string;
  verificationStatus: string;
  className?: string;
}

export default function QuestionTrustBadge({ status, verificationStatus, className = '' }: QuestionTrustBadgeProps) {
  const level = deriveTrustLevel({ status, verificationStatus });
  const Icon = TRUST_ICON[level];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${TRUST_STYLE[level]} ${className}`}>
      <Icon className="w-3 h-3" aria-hidden="true" /> {TRUST_LABEL[level]}
    </span>
  );
}
