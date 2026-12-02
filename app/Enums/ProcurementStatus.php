<?php

namespace App\Enums;

/**
 * Follows the need's quotes by itself: see VendorNeed::syncProcurementStatus().
 */
enum ProcurementStatus: string
{
    case Drafting = 'drafting';
    case Searching = 'searching';
    case Deal = 'deal';

    public function label(): string
    {
        return match ($this) {
            self::Drafting => 'Not started',
            self::Searching => 'Finding vendors',
            self::Deal => 'Vendor chosen',
        };
    }

    /**
     * What the status means, in one sentence.
     */
    public function description(): string
    {
        return match ($this) {
            self::Drafting => 'No offer yet.',
            self::Searching => 'At least one offer. None chosen yet.',
            self::Deal => 'A vendor is chosen.',
        };
    }

    /**
     * Whether a vendor has been secured for the need.
     */
    public function isSecured(): bool
    {
        return $this === self::Deal;
    }
}
