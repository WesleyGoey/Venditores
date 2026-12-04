<?php

namespace App\Http\Controllers;

use App\Enums\EventStatus;
use App\Enums\QuoteStatus;
use App\Models\Quote;
use App\Models\RecommendedVendor;
use App\Models\User;
use App\Models\VendorReview;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class VendorReviewController extends Controller
{
    /**
     * Create or replace the signed in user's review. One review per user per vendor.
     */
    public function store(Request $request, RecommendedVendor $vendor): RedirectResponse
    {
        abort_if($request->user()->is_admin || $request->user()->is_vendor, 403, 'Admins and vendors cannot review vendors.');
        abort_unless(RecommendedVendor::query()->approved()->whereKey($vendor->id)->exists(), 404);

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
     * Review one order: a registered vendor the user chose for one of their completed events. One review per order,
     * saving again edits it, and ordering the same vendor for another event allows another review.
     * A vendor typed by hand is never reviewable: the same name can belong to many different businesses.
     */
    public function storeForOrder(Request $request, Quote $quote): RedirectResponse
    {
        $user = $request->user();
        abort_if($user->is_admin || $user->is_vendor, 403, 'Admins and vendors cannot review vendors.');
        abort_unless($this->isCompletedOrderOf($user, $quote), 403, 'You can only review a vendor you chose for a completed event.');
        abort_unless($quote->isReviewable(), 403, 'Only vendors with an account can be reviewed.');

        $data = $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);

        // Rating is shown per menu, so every menu in the order gets the same review.
        foreach ($quote->menus as $menu) {
            VendorReview::updateOrCreate(['quote_id' => $quote->id, 'recommended_vendor_id' => $menu->id], [
                'user_id' => $user->id,
                'vendor_name' => null,
                'rating' => $data['rating'],
                'comment' => $data['comment'] ?? null,
            ]);
        }

        return back()->with('success', 'Review saved.');
    }

    public function destroyForOrder(Request $request, Quote $quote): RedirectResponse
    {
        // Deleted one by one so each fires its model event, which pings open browsers.
        VendorReview::query()->where('quote_id', $quote->id)->where('user_id', $request->user()->id)->get()->each->delete();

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
}
