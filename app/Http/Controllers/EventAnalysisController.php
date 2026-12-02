<?php

namespace App\Http\Controllers;

use App\Enums\QuoteStatus;
use App\Models\Event;
use App\Services\Gemini\ProposalAnalyzer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;

class EventAnalysisController extends Controller
{
    /**
     * Analyze the event proposal with Gemini and rebuild its vendor needs.
     */
    public function store(Event $event, ProposalAnalyzer $analyzer): RedirectResponse
    {
        Gate::authorize('update', $event);

        if (! $event->hasProposal()) {
            return back()->with('error', 'Upload a proposal PDF before running the analysis.');
        }

        // Analyzing replaces every vendor need with its quotes, so a vendor that was already chosen would be lost.
        $hasChosenVendor = $event->vendorNeeds()
            ->whereHas('quotes', fn (Builder $quotes) => $quotes->where('status', QuoteStatus::Accepted->value))
            ->exists();

        if ($hasChosenVendor) {
            return back()->with('error', 'A vendor is already chosen for this event. Un-choose it first, because analyzing again deletes all vendor needs and quotes.');
        }

        set_time_limit(180);

        $event = $analyzer->analyze($event);

        return to_route('events.show', $event)->with(
            'success',
            "Proposal analyzed: {$event->vendorNeeds()->count()} vendor needs were created.",
        );
    }
}
