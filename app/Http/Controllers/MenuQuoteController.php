<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreMenuQuotesRequest;
use App\Models\Event;
use App\Models\VendorNeed;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;

class MenuQuoteController extends Controller
{
    /**
     * Add the menus a user ticked as separate quotes, one per menu, so each menu is compared and chosen on its own.
     */
    public function store(StoreMenuQuotesRequest $request, Event $event, VendorNeed $vendorNeed): RedirectResponse
    {
        $quotes = $request->validated('quotes');

        DB::transaction(function () use ($vendorNeed, $quotes): void {
            foreach ($quotes as $line) {
                $quote = $vendorNeed->quotes()->create([
                    'vendor_name' => $line['vendor_name'],
                    'vendor_contact' => $line['vendor_contact'] ?? null,
                    'price' => $line['price'],
                    'notes' => $line['notes'] ?? null,
                ]);

                $quote->menus()->sync([$line['menu_id']]);
            }

            $vendorNeed->syncProcurementStatus();
        });

        $count = count($quotes);

        return back()->with('success', $count === 1 ? 'Quote added.' : "{$count} quotes added, one for each menu.");
    }
}
