<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A quote added from a registered vendor keeps a link to it. Only those quotes can be reviewed:
     * a name typed by hand can belong to many businesses, so it never collects reviews.
     */
    public function up(): void
    {
        Schema::table('quotes', function (Blueprint $table) {
            $table->foreignId('recommended_vendor_id')->nullable()->after('vendor_need_id')->constrained()->nullOnDelete();
        });

        // Orders already reviewed as a registered vendor keep that link.
        DB::table('vendor_reviews')
            ->whereNotNull('quote_id')
            ->whereNotNull('recommended_vendor_id')
            ->get(['quote_id', 'recommended_vendor_id'])
            ->each(fn (object $review) => DB::table('quotes')
                ->where('id', $review->quote_id)
                ->update(['recommended_vendor_id' => $review->recommended_vendor_id]));
    }

    public function down(): void
    {
        Schema::table('quotes', function (Blueprint $table) {
            $table->dropConstrainedForeignId('recommended_vendor_id');
        });
    }
};
