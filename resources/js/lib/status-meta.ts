import { formatDaysRemaining } from '@/lib/format';
import { type EventStatus, type ProcurementStatus, type QuoteStatus, type RiskLevel, type VendorStatus } from '@/types';

/**
 * State is a shape plus a word, never a hue per state (DESIGN.md, Mark-Not-Hue).
 * dash: not started. ring: open. live: needs you now (the one blue mark). check: settled. done: settled and closed.
 * cross: turned down. alert: act now. passed: the date is behind you.
 */
export type MarkKind = 'dash' | 'ring' | 'live' | 'check' | 'done' | 'cross' | 'alert' | 'passed';

export interface StatusMeta {
    label: string;
    description: string;
    mark: MarkKind;
}

/** Order matters: it is the order of the procurement pipeline. */
export const procurementOrder: ProcurementStatus[] = ['drafting', 'searching', 'deal'];

export const procurementMeta: Record<ProcurementStatus, StatusMeta> = {
    drafting: { label: 'Not started', description: 'No offer yet.', mark: 'dash' },
    searching: { label: 'Finding vendors', description: 'At least one offer. None chosen yet.', mark: 'live' },
    deal: { label: 'Vendor chosen', description: 'A vendor is chosen.', mark: 'check' },
};

export const quoteMeta: Record<QuoteStatus, StatusMeta> = {
    pending: { label: 'Under review', description: 'Not decided yet.', mark: 'ring' },
    accepted: { label: 'Chosen', description: 'Picked. The need moves to "Vendor chosen".', mark: 'check' },
    rejected: { label: 'Declined', description: 'Turned down. No longer an option.', mark: 'cross' },
};

/** A vendor a vendor account listed, as the owner sees it. */
export const vendorMeta: Record<VendorStatus, StatusMeta> = {
    pending: { label: 'Waiting for approval', description: 'The admin has not decided yet. Users do not see it.', mark: 'ring' },
    approved: { label: 'Approved', description: 'Users see it as a recommended vendor.', mark: 'check' },
    rejected: { label: 'Not approved', description: 'Read the admin note, change the vendor and save to ask again.', mark: 'cross' },
};

export const eventMeta: Record<EventStatus, StatusMeta> = {
    ongoing: { label: 'Not completed', description: 'The event is still being prepared.', mark: 'ring' },
    completed: { label: 'Completed', description: 'Event finished.', mark: 'done' },
};

/** Days left at or under which an event counts as urgent or as a warning. Matches RiskMonitor on the server. */
export const URGENT_WITHIN_DAYS = 30;
export const WARNING_WITHIN_DAYS = 60;

export const riskMeta: Record<RiskLevel, StatusMeta> = {
    passed: { label: 'Date passed', description: 'The event date is behind you. Mark it completed or change the date.', mark: 'passed' },
    urgent: { label: 'Urgent', description: `${URGENT_WITHIN_DAYS} days or less to the event.`, mark: 'alert' },
    warning: { label: 'Warning', description: `${WARNING_WITHIN_DAYS} days or less to the event.`, mark: 'ring' },
    low: { label: 'On track', description: 'More than 60 days to the event.', mark: 'dash' },
};

/** Why an event got its deadline level, in one sentence, so the badge never stands alone. */
export function riskReason(level: RiskLevel, daysRemaining: number): string {
    const left = formatDaysRemaining(daysRemaining);

    switch (level) {
        case 'passed':
            return `${left}. Mark it completed or change the date.`;
        case 'urgent':
            return `${left}. Urgent means ${URGENT_WITHIN_DAYS} days or less to the event.`;
        case 'warning':
            return `${left}. Warning means ${WARNING_WITHIN_DAYS} days or less to the event.`;
        case 'low':
            return `${left}. On track: more than ${WARNING_WITHIN_DAYS} days to the event.`;
    }
}
