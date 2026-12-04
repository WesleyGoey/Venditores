<?php

namespace App\Http\Controllers;

use App\Enums\QuoteStatus;
use App\Http\Requests\StoreQuoteRequest;
use App\Http\Requests\UpdateQuoteRequest;
use App\Models\Event;
use App\Models\Quote;
use App\Models\VendorNeed;
use App\Services\MatchScoreCalculator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;

class QuoteController extends Controller
{
    public function __construct(private MatchScoreCalculator $calculator) {}

    /**
     * Store a vendor quote for the need.
     */
    public function store(StoreQuoteRequest $request, Event $event, VendorNeed $vendorNeed): RedirectResponse
    {
        $quote = $vendorNeed->quotes()->create($request->safe()->except('menu_ids'));
        $quote->menus()->sync($request->validated('menu_ids') ?? []);

        if ($quote->status === QuoteStatus::Accepted) {
            $this->unchooseOthers($vendorNeed, $quote);
        }

        $vendorNeed->syncProcurementStatus();

        return back()->with('success', 'Quote added.');
    }

    /**
     * Update a vendor quote.
     */
    public function update(UpdateQuoteRequest $request, Event $event, VendorNeed $vendorNeed, Quote $quote): RedirectResponse
    {
        $quote->fill($request->validated());

        // A renamed quote is no longer the registered vendor it came from.
        if ($quote->isDirty('vendor_name')) {
            $quote->menus()->detach();
        }

        if ($quote->isDirty('price') && $quote->spec_score !== null) {
            $quote->fill($this->calculator->calculate($quote->spec_score, $quote->price, $vendorNeed->allocated_budget));
        }

        $quote->save();

        if ($quote->wasChanged('status') && $quote->status === QuoteStatus::Accepted) {
            $this->unchooseOthers($vendorNeed, $quote);
        }

        if ($quote->wasChanged('status')) {
            $vendorNeed->syncProcurementStatus();
        }

        return back()->with('success', 'Quote updated.');
    }

    /**
     * Delete a vendor quote.
     */
    public function destroy(Event $event, VendorNeed $vendorNeed, Quote $quote): RedirectResponse
    {
        Gate::authorize('update', $event);

        $quote->delete();

        $vendorNeed->syncProcurementStatus();

        return back()->with('success', 'Quote deleted.');
    }

    /**
     * A need has one chosen vendor. Choosing a quote sends the quote that was chosen before back to pending.
     */
    private function unchooseOthers(VendorNeed $vendorNeed, Quote $chosen): void
    {
        $vendorNeed->quotes()
            ->whereKeyNot($chosen->id)
            ->where('status', QuoteStatus::Accepted->value)
            ->update(['status' => QuoteStatus::Pending->value]);
    }
}
