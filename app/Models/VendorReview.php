<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\DB;

/**
 * A rating of a recommended vendor, or of a vendor a user entered themselves (stored by name).
 */
class VendorReview extends Model
{
    protected $fillable = [
        'user_id',
        'quote_id',
        'recommended_vendor_id',
        'vendor_name',
        'rating',
        'comment',
    ];

    protected function casts(): array
    {
        return [
            'rating' => 'integer',
        ];
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(RecommendedVendor::class, 'recommended_vendor_id');
    }

    /**
     * The order (accepted quote) this review is about. Null for reviews written before reviews were tied to orders.
     */
    public function quote(): BelongsTo
    {
        return $this->belongsTo(Quote::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Vendors without a recommended entry are known by name only, so names are compared ignoring case.
     */
    public static function keyFor(string $vendorName): string
    {
        return mb_strtolower(trim($vendorName));
    }

    /**
     * Rating, count and reviews for each vendor name, keyed by keyFor(). A name that matches a
     * recommended vendor uses that vendor's reviews.
     *
     * shortcut: loads every review of the given names, move to SQL aggregates if a vendor gets thousands.
     *
     * @param  iterable<string>  $vendorNames
     * @return array<string, array{rating: float|null, reviews_count: int, my_review: array{rating: int, comment: string|null}|null, reviews: list<array<string, mixed>>}>
     */
    public static function summariesFor(iterable $vendorNames, ?User $viewer = null): array
    {
        $keys = collect($vendorNames)->map(fn (string $name): string => self::keyFor($name))->unique()->values();

        if ($keys->isEmpty()) {
            return [];
        }

        // A quote from a vendor account carries the vendor's name, so its menus are found through the owner too.
        $recommended = RecommendedVendor::query()
            ->with('owner:id,name,company_name')
            ->where(fn ($match) => $match
                ->whereIn(DB::raw('lower(name)'), $keys->all())
                ->orWhereHas('owner', fn ($owner) => $owner->whereIn(DB::raw('lower(company_name)'), $keys->all())))
            ->get(['id', 'name', 'user_id'])
            ->mapWithKeys(fn (RecommendedVendor $vendor): array => [
                $vendor->id => $keys->contains(self::keyFor($vendor->name)) ? self::keyFor($vendor->name) : self::keyFor((string) $vendor->owner?->company_name),
            ]);

        return self::query()
            ->with(['user:id,name', 'quote.vendorNeed.event:id,name'])
            ->where(fn ($query) => $query
                ->whereIn('vendor_name', $keys->all())
                ->orWhereIn('recommended_vendor_id', $recommended->keys()->all()))
            ->latest()
            ->get()
            ->groupBy(fn (VendorReview $review): string => $review->vendor_name ?? $recommended[$review->recommended_vendor_id])
            // An order with several menus has one review row per menu; count it once.
            ->map(fn ($reviews) => $reviews->unique(fn (VendorReview $review): string => $review->quote_id ? 'quote-'.$review->quote_id : 'review-'.$review->id))
            ->map(fn ($reviews): array => [
                'rating' => round((float) $reviews->avg('rating'), 1),
                'reviews_count' => $reviews->count(),
                'my_review' => $viewer ? $reviews->firstWhere('user_id', $viewer->id)?->only(['rating', 'comment']) : null,
                'reviews' => $reviews->map(fn (VendorReview $review): array => [
                    'id' => $review->id,
                    'user' => $review->user->name,
                    // The event the review was written for, shown only to its author: other users' event names stay private.
                    'event' => $viewer?->is($review->user) ? $review->quote?->vendorNeed?->event?->name : null,
                    'rating' => $review->rating,
                    'comment' => $review->comment,
                    'created_at' => $review->created_at->toDateString(),
                ])->values()->all(),
            ])
            ->all();
    }
}
