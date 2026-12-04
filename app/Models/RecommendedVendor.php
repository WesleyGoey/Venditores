<?php

namespace App\Models;

use App\Enums\VendorStatus;
use Database\Factories\RecommendedVendorFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One menu (offering) of a vendor. Vendor accounts list their menus here, and users see them once the admin
 * approves the account. Rows without an owner were added by the admin before vendor accounts existed.
 */
class RecommendedVendor extends Model
{
    /** @use HasFactory<RecommendedVendorFactory> */
    use HasFactory;

    protected $fillable = [
        'name',
        'category',
        'description',
        'contact',
        'website',
        'price_estimate',
        'unit',
    ];

    protected function casts(): array
    {
        return [
            'price_estimate' => 'integer',
            'status' => VendorStatus::class,
        ];
    }

    /**
     * The vendor account that listed it, or null when the admin added it.
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * What users may see and review: approved menus of an approved vendor account, or of no account (added by the admin).
     */
    public function scopeApproved(Builder $query): void
    {
        $query->where('status', VendorStatus::Approved->value)
            ->where(fn (Builder $owned) => $owned
                ->whereNull('user_id')
                ->orWhereHas('owner', fn (Builder $owner) => $owner->where('vendor_status', VendorStatus::Approved->value)));
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(VendorReview::class);
    }

    /**
     * Vendors whose category matches a vendor need category, ignoring case.
     * "Catering" matches "Catering & Snacks" and the other way around.
     */
    public function scopeForCategory(Builder $query, string $category): void
    {
        $needle = mb_strtolower(trim($category));

        $query->where(fn (Builder $match) => $match
            ->whereRaw('lower(category) like ?', ['%'.$needle.'%'])
            ->orWhereRaw("cast(? as text) like '%' || lower(category) || '%'", [$needle]));
    }
}
