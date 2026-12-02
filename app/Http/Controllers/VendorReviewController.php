<?php

namespace App\Http\Controllers;

use App\Enums\EventStatus;
use App\Enums\QuoteStatus;
use App\Enums\VendorStatus;
use App\Models\Quote;
use App\Models\RecommendedVendor;
use App\Models\User;
use App\Models\VendorReview;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class VendorReviewController extends Controller
{
    /**
     * Create or replace the signed in user's review. One review per user per vendor.
     */
    public function store(Request $request, RecommendedVendor $vendor): RedirectResponse
    {
        abort_if($request->user()->is_admin || $request->user()->is_vendor, 403, 'Admins and vendors cannot review vendors.');
        abort_unless($vendor->status === VendorStatus::Approved, 404);

        $data = $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);

        $vendor->reviews()->updateOrCreate(['user_id' => $request->user()->id], $data);

        return back()->with('success', 'Review saved.');
    }

    public function destroy(Request $request, RecommendedVendor $vendor): RedirectResponse
    {
        // Deleted one by one so each fires its model event, which pings open browsers.
        $vendor->reviews()->where('user_id', $request->user()->id)->get()->each->delete();

        return back()->with('success', 'Review deleted.');
    }

    /**
     * Review any vendor the user chose for one of their events, by name.
     * A name that matches a recommended vendor goes to that vendor's reviews.
     */
    public function storeByName(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_if($user->is_admin || $user->is_vendor, 403, 'Admins and vendors cannot review vendors.');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);

        $key = VendorReview::keyFor($data['name']);
        abort_unless($this->hasChosen($user, $key), 403, 'You can only review vendors you chose for a completed event.');

        $values = ['rating' => $data['rating'], 'comment' => $data['comment'] ?? null];

        if ($recommended = $this->recommendedNamed($key)) {
            $recommended->reviews()->updateOrCreate(['user_id' => $user->id], $values);
        } else {
            VendorReview::updateOrCreate(['vendor_name' => $key, 'user_id' => $user->id], $values);
        }

        return back()->with('success', 'Review saved.');
    }

    public function destroyByName(Request $request): RedirectResponse
    {
        $key = VendorReview::keyFor($request->validate(['name' => ['required', 'string', 'max:255']])['name']);
        $recommended = $this->recommendedNamed($key);

        VendorReview::query()
            ->where('user_id', $request->user()->id)
            ->where(fn ($query) => $recommended
                ? $query->where('recommended_vendor_id', $recommended->id)
                : $query->where('vendor_name', $key))
            ->get()
            ->each->delete();

        return back()->with('success', 'Review deleted.');
    }

    /**
     * Review one order: a vendor the user chose for one of their completed events. One review per order,
     * saving again edits it, and ordering the same vendor for another event allows another review.
     */
    public function storeForOrder(Request $request, Quote $quote): RedirectResponse
    {
        $user = $request->user();
        abort_if($user->is_admin || $user->is_vendor, 403, 'Admins and vendors cannot review vendors.');
        abort_unless($this->isCompletedOrderOf($user, $quote), 403, 'You can only review a vendor you chose for a completed event.');

        $data = $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);

        $key = VendorReview::keyFor($quote->vendor_name);
        $recommended = $this->recommendedNamed($key);

        VendorReview::updateOrCreate(['quote_id' => $quote->id], [
            'user_id' => $user->id,
            'recommended_vendor_id' => $recommended?->id,
            'vendor_name' => $recommended ? null : $key,
            'rating' => $data['rating'],
            'comment' => $data['comment'] ?? null,
        ]);

        return back()->with('success', 'Review saved.');
    }

    public function destroyForOrder(Request $request, Quote $quote): RedirectResponse
    {
        VendorReview::query()->where('quote_id', $quote->id)->where('user_id', $request->user()->id)->first()?->delete();

        return back()->with('success', 'Review deleted.');
    }

    private function isCompletedOrderOf(User $user, Quote $quote): bool
    {
        $event = $quote->vendorNeed->event;

        // Anyone can type a quote and accept it, so only an event the user marked completed counts as an order.
        return $quote->status === QuoteStatus::Accepted
            && $event->user()->is($user)
            && $event->status === EventStatus::Completed;
    }

    private function hasChosen(User $user, string $key): bool
    {
        return Quote::query()
            ->where('status', QuoteStatus::Accepted->value)
            ->whereRaw('lower(trim(vendor_name)) = ?', [$key])
            // Anyone can type a quote and accept it, so only an event the user marked completed counts as having worked with the vendor.
            ->whereHas('vendorNeed.event', fn ($events) => $events->whereBelongsTo($user)->where('status', EventStatus::Completed->value))
            ->exists();
    }

    private function recommendedNamed(string $key): ?RecommendedVendor
    {
        return RecommendedVendor::query()->approved()->where(DB::raw('lower(name)'), $key)->first();
    }
}
