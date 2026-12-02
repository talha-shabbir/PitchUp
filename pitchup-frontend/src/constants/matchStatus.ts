import type { BadgeTone } from '../components/ui/Badge';
import type { MatchStatus } from '../api/match';

export const STATUS_LABEL: Record<MatchStatus, string> = {
    PENDING: 'Pending',
    CONFIRMED: 'Confirmed',
    IN_PROGRESS: 'In Progress',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
};

export const STATUS_TONE: Record<MatchStatus, BadgeTone> = {
    PENDING: 'warning',
    CONFIRMED: 'success',
    IN_PROGRESS: 'info',
    COMPLETED: 'neutral',
    CANCELLED: 'danger',
};

export interface StatusAction {
    label: string;
    next: MatchStatus;
    variant: 'primary' | 'danger';
}

// Mirrors the server's transition rules. The server still enforces them.
// A pending match was accepted by the host; only the challenging captain confirms it.
export function getStatusActions(status: MatchStatus, isChallenger: boolean): StatusAction[] {
    switch (status) {
        case 'PENDING':
            return [
                ...(isChallenger
                    ? [{ label: 'Confirm Match', next: 'CONFIRMED' as const, variant: 'primary' as const }]
                    : []),
                { label: 'Cancel', next: 'CANCELLED', variant: 'danger' },
            ];
        case 'CONFIRMED':
            return [
                { label: 'Start Match', next: 'IN_PROGRESS', variant: 'primary' },
                { label: 'Cancel', next: 'CANCELLED', variant: 'danger' },
            ];
        case 'IN_PROGRESS':
            return [{ label: 'Mark Completed', next: 'COMPLETED', variant: 'primary' }];
        default:
            return [];
    }
}

export const isActiveStatus = (status: MatchStatus) =>
    status === 'PENDING' || status === 'CONFIRMED' || status === 'IN_PROGRESS';