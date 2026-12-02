<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * An event is now either completed or not, and a need's status follows its quotes
     * (no "Comparing offers" or "Paid" any more).
     */
    public function up(): void
    {
        DB::table('events')->where('status', '!=', 'completed')->update(['status' => 'ongoing']);

        Schema::table('events', function (Blueprint $table) {
            $table->string('status')->default('ongoing')->change();
        });

        DB::statement(<<<'SQL'
            update vendor_needs set procurement_status = case
                when exists (select 1 from quotes where quotes.vendor_need_id = vendor_needs.id and quotes.status = 'accepted') then 'deal'
                when exists (select 1 from quotes where quotes.vendor_need_id = vendor_needs.id) then 'searching'
                else 'drafting'
            end
            SQL);
    }

    /**
     * Reverse the migrations. Needs keep their status: every new value is also an old one.
     */
    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->string('status')->default('draft')->change();
        });

        DB::table('events')->where('status', 'ongoing')->whereNotNull('analyzed_at')->update(['status' => 'analyzed']);
        DB::table('events')->where('status', 'ongoing')->update(['status' => 'draft']);
    }
};
