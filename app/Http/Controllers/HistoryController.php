<?php

namespace App\Http\Controllers;

use App\Enums\EventStatus;
use App\Enums\QuoteStatus;
use App\Models\Event;
use App\Models\VendorNeed;
use App\Models\VendorReview;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The user's completed events with the vendors that were chosen for each. An event shows up here once it is marked completed.
 */
class HistoryController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $user = $request->user();

        $events = $user->events()
            ->where('status', EventStatus::Completed->value)
            ->with(['vendorNeeds' => fn ($needs) => $needs
                ->with(['quotes' => fn ($quotes) => $quotes->where('status', QuoteStatus::Accepted->value)->with('menus:id')])
                ->orderBy('category')])
            ->orderByDesc('event_date')
            ->get();

        // The user's own review of each order, keyed by the accepted quote it is about.
        $orderReviews = VendorReview::query()
            ->whereBelongsTo($user)
            ->whereIn('quote_id', $events->pluck('vendorNeeds')->flatten()->pluck('quotes')->flatten()->pluck('id'))
            ->get(['quote_id', 'rating', 'comment'])
            ->keyBy('quote_id');

        $events = $events->map(fn (Event $event): array => [
            'id' => $event->id,
            'name' => $event->name,
            'event_date' => $event->event_date->toDateString(),
            'location' => $event->location,
            'status' => $event->status,
            'vendors' => $event->vendorNeeds
                ->filter(fn (VendorNeed $need): bool => $need->quotes->isNotEmpty())
                ->map(fn (VendorNeed $need): array => [
                    'need_id' => $need->id,
                    'quote_id' => $need->quotes->first()->id,
                    'can_review' => $need->quotes->first()->isReviewable(),
                    'review' => $orderReviews->get($need->quotes->first()->id)?->only(['rating', 'comment']),
                    'category' => $need->category,
                    'name' => $need->quotes->first()->vendor_name,
                    'contact' => $need->quotes->first()->vendor_contact,
                    'price' => $need->quotes->first()->price,
                    'procurement_status' => $need->procurement_status,
                ])
                ->values(),
        ]);

        return Inertia::render('history/index', [
            'events' => $events,
            'reviews' => VendorReview::summariesFor($events->pluck('vendors')->flatten(1)->pluck('name'), $user),
        ]);
    }
}
