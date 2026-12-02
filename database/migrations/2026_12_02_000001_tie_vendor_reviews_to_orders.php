<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A review belongs to one order (an accepted quote), so a user reviews a vendor once per order
     * and again when they order the same vendor for another event.
     */
    public function up(): void
    {
        Schema::table('vendor_reviews', function (Blueprint $table) {
            // The review stays on the vendor when its event is deleted or analyzed again.
            $table->foreignId('quote_id')->nullable()->after('user_id')->constrained()->nullOnDelete();
            $table->dropUnique(['recommended_vendor_id', 'user_id']);
            $table->dropUnique(['vendor_name', 'user_id']);
            $table->unique('quote_id');
        });

        // Link each existing review to the latest order of that vendor in a completed event of its author.
        DB::table('vendor_reviews')->orderBy('id')->get()->each(function (object $review): void {
            $name = $review->vendor_name ?? DB::table('recommended_vendors')->where('id', $review->recommended_vendor_id)->value('name');

            $quoteId = DB::table('quotes')
                ->join('vendor_needs', 'vendor_needs.id', '=', 'quotes.vendor_need_id')
                ->join('events', 'events.id', '=', 'vendor_needs.event_id')
                ->where('events.user_id', $review->user_id)
                ->where('events.status', 'completed')
                ->where('quotes.status', 'accepted')
                ->whereRaw('lower(trim(quotes.vendor_name)) = ?', [mb_strtolower(trim((string) $name))])
                ->whereNotExists(fn ($linked) => $linked->from('vendor_reviews as linked')->whereColumn('linked.quote_id', 'quotes.id'))
                ->orderByDesc('events.event_date')
                ->value('quotes.id');

            if ($quoteId !== null) {
                DB::table('vendor_reviews')->where('id', $review->id)->update(['quote_id' => $quoteId]);
            }
        });
    }

    /**
     * Fails when a user has more than one review of the same vendor, since the old rule allowed only one.
     */
    public function down(): void
    {
        Schema::table('vendor_reviews', function (Blueprint $table) {
            $table->dropUnique(['quote_id']);
            $table->dropConstrainedForeignId('quote_id');
            $table->unique(['recommended_vendor_id', 'user_id']);
            $table->unique(['vendor_name', 'user_id']);
        });
    }
};
