<?php

namespace App\Http\Controllers;

use App\Enums\QuoteStatus;
use App\Http\Requests\StoreVendorNeedRequest;
use App\Http\Requests\UpdateVendorNeedRequest;
use App\Models\Event;
use App\Models\RecommendedVendor;
use App\Models\VendorNeed;
use App\Models\VendorReview;
use App\Services\MatchScoreCalculator;
use App\Services\VendorHistory;
use App\Support\VendorCategories;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class VendorNeedController extends Controller
{
    /**
     * Display a vendor need with its quotes.
     */
    public function show(Request $request, Event $event, VendorNeed $vendorNeed, VendorHistory $history): Response
    {
        Gate::authorize('view', $event);

        $vendorNeed->load([
            'quotes' => fn ($query) => $query
                ->orderByRaw('match_score is null')
                ->orderByDesc('match_score')
                ->orderBy('price'),
        ]);

        return Inertia::render('vendor-needs/show', [
            'event' => [
                ...$event->only(['id', 'name', 'location', 'total_budget', 'status']),
                'event_date' => $event->event_date->toDateString(),
            ],
            'vendorNeed' => $vendorNeed,
            'recommendedVendors' => RecommendedVendor::query()
                ->approved()
                ->with('owner:id,name,company_name')
                ->withAvg('reviews', 'rating')
                ->withCount('reviews')
                ->orderByRaw('lower(category)')
                ->orderBy('name')
                ->get()
                ->map(fn (RecommendedVendor $vendor): array => [
                    ...$vendor->only(['id', 'name', 'category', 'description', 'contact', 'website', 'price_estimate', 'unit']),
                    'owner' => $vendor->owner?->displayName(),
                    'rating' => $vendor->reviews_avg_rating !== null ? round((float) $vendor->reviews_avg_rating, 1) : null,
                    'reviews_count' => $vendor->reviews_count,
                    'matches_need' => VendorCategories::sameOrRelated($vendor->category, $vendorNeed->category),
                ]),
            'relatedCategories' => VendorCategories::relatedTo($vendorNeed->category),
            'usedVendors' => $this->usedVendors($history->vendorsUsedBy($request->user(), $vendorNeed->id), $vendorNeed),
            'quoteStatuses' => array_map(
                fn (QuoteStatus $status): array => ['value' => $status->value, 'label' => $status->label()],
                QuoteStatus::cases(),
            ),
        ]);
    }

    /**
     * Store a manually added vendor need.
     */
    public function store(StoreVendorNeedRequest $request, Event $event): RedirectResponse
    {
        $event->vendorNeeds()->create($request->validated());

        return back()->with('success', 'Vendor need added.');
    }

    /**
     * Update a vendor need.
     */
    public function update(UpdateVendorNeedRequest $request, Event $event, VendorNeed $vendorNeed, MatchScoreCalculator $calculator): RedirectResponse
    {
        $vendorNeed->fill($request->validated());

        if ($vendorNeed->isDirty('allocated_budget')) {
            $vendorNeed->allocation_basis_points = null;
        }

        $vendorNeed->save();

        if ($vendorNeed->wasChanged('allocated_budget')) {
            $vendorNeed->rescoreQuotes($calculator);
        }

        return back()->with('success', 'Vendor need updated.');
    }

    /**
     * Delete a vendor need and its quotes.
     */
    public function destroy(Event $event, VendorNeed $vendorNeed): RedirectResponse
    {
        Gate::authorize('update', $event);

        $vendorNeed->delete();

        return to_route('events.show', $event)->with('success', 'Vendor need deleted.');
    }

    /**
     * Vendors the user chose before, with their rating and whether they fit this need.
     *
     * @param  Collection<int, array<string, mixed>>  $vendors
     * @return Collection<int, array<string, mixed>>
     */
    private function usedVendors(Collection $vendors, VendorNeed $vendorNeed): Collection
    {
        $reviews = VendorReview::summariesFor($vendors->pluck('name'));
        $owners = RecommendedVendor::query()
            ->whereIn('id', $vendors->pluck('recommended_vendor_id')->filter())
            ->with('owner:id,name,company_name')
            ->get()
            ->mapWithKeys(fn (RecommendedVendor $vendor): array => [$vendor->id => $vendor->owner?->displayName()]);

        return $vendors->map(fn (array $vendor): array => [
            ...$vendor,
            'owner' => $owners[$vendor['recommended_vendor_id']] ?? null,
            'matches_need' => VendorCategories::sameOrRelated($vendor['category'], $vendorNeed->category),
            'rating' => $reviews[VendorReview::keyFor($vendor['name'])]['rating'] ?? null,
            'reviews_count' => $reviews[VendorReview::keyFor($vendor['name'])]['reviews_count'] ?? 0,
        ]);
    }
}
