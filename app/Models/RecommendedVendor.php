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

    /**
     * The menu fields everyone sees, next to the contact and link from listing().
     *
     * @var list<string>
     */
    public const LISTING_FIELDS = ['id', 'name', 'category', 'description', 'price_estimate', 'unit'];

    protected function casts(): array
    {
        return [
            'price_estimate' => 'integer',
            'position' => 'integer',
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

    /**
     * The menu as committees see it. A vendor account gives its contact and link once, so every menu it lists shares them;
     * a menu the admin added keeps its own. Load the owner first to avoid one query per menu.
     *
     * @return array{id: int, name: string, category: string, description: ?string, price_estimate: ?int, unit: ?string, contact: ?string, website: ?string}
     */
    public function listing(): array
    {
        return [
            ...$this->only(self::LISTING_FIELDS),
            'contact' => $this->user_id !== null ? $this->owner?->vendor_contact : $this->contact,
            'website' => $this->user_id !== null ? $this->owner?->vendor_website : $this->website,
        ];
    }

    /**
     * Menus in the order their vendor put them in.
     */
    public function scopeInVendorOrder(Builder $query): void
    {
        $query->orderBy('position')->orderBy('id');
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
