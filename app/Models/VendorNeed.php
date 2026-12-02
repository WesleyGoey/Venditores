<?php

namespace App\Models;

use App\Enums\ProcurementStatus;
use App\Enums\QuoteStatus;
use App\Services\MatchScoreCalculator;
use Database\Factories\VendorNeedFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class VendorNeed extends Model
{
    /** @use HasFactory<VendorNeedFactory> */
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'category',
        'specification',
        'allocated_budget',
        'allocation_basis_points',
        'is_vital',
        'procurement_status',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'allocated_budget' => 'integer',
            'allocation_basis_points' => 'integer',
            'is_vital' => 'boolean',
            'procurement_status' => ProcurementStatus::class,
        ];
    }

    /**
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * @return HasMany<Quote, $this>
     */
    public function quotes(): HasMany
    {
        return $this->hasMany(Quote::class);
    }

    /**
     * Keep the procurement status in step after a quote was changed or deleted.
     *
     * Moving forward (a quote was chosen) is handled by the caller. This only
     * steps back when the quote that justified the current status is gone:
     * the chosen quote was un-chosen, or the last active offer was declined.
     */
    public function stepBackAfterQuoteChange(?QuoteStatus $previousQuoteStatus): void
    {
        $quoteStatuses = $this->quotes()->pluck('status');

        if (
            $this->procurement_status === ProcurementStatus::Deal
            && $previousQuoteStatus === QuoteStatus::Accepted
            && ! $quoteStatuses->contains(QuoteStatus::Accepted)
        ) {
            $this->update(['procurement_status' => ProcurementStatus::Quoted]);
        }

        if (
            $this->procurement_status === ProcurementStatus::Quoted
            && ! $quoteStatuses->contains(fn (QuoteStatus $status): bool => $status !== QuoteStatus::Rejected)
        ) {
            $this->update(['procurement_status' => ProcurementStatus::Searching]);
        }
    }

    /**
     * Score the quotes again against the current budget. Needed whenever allocated_budget changes,
     * or the ranking keeps the price scores of the old budget.
     */
    public function rescoreQuotes(MatchScoreCalculator $calculator): void
    {
        $this->quotes()->whereNotNull('spec_score')->get()->each(
            fn (Quote $quote): bool => $quote->update($calculator->calculate($quote->spec_score, $quote->price, $this->allocated_budget)),
        );
    }

    /**
     * Needs that have no quotes yet, or whose quotes were all rejected.
     *
     * @param  Builder<VendorNeed>  $query
     */
    public function scopeCritical(Builder $query): void
    {
        $query->whereDoesntHave('quotes', function (Builder $quotes) {
            $quotes->where('status', '!=', QuoteStatus::Rejected->value);
        });
    }
}
