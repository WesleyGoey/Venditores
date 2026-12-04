<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The admin now approves a vendor account once, not each menu it lists. A recommended_vendors row is one menu.
 * A quote can hold several menus of the same vendor, and a review of that order is stored once per menu,
 * so every menu in the order gets the rating.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('vendor_status')->nullable()->after('is_vendor')->index();
            $table->text('vendor_note')->nullable()->after('vendor_status');
        });

        Schema::create('quote_menus', function (Blueprint $table) {
            $table->id();
            $table->foreignId('quote_id')->constrained()->cascadeOnDelete();
            $table->foreignId('recommended_vendor_id')->constrained()->cascadeOnDelete();
            $table->unique(['quote_id', 'recommended_vendor_id']);
        });

        Schema::table('vendor_reviews', function (Blueprint $table) {
            $table->dropUnique(['quote_id']);
            $table->unique(['quote_id', 'recommended_vendor_id']);
        });

        // An account that already had an approved menu was checked by the admin; the rest wait.
        DB::table('users')->where('is_vendor', true)->update(['vendor_status' => 'pending']);
        DB::table('users')
            ->where('is_vendor', true)
            ->whereExists(fn ($menus) => $menus->from('recommended_vendors')
                ->whereColumn('recommended_vendors.user_id', 'users.id')
                ->where('recommended_vendors.status', 'approved'))
            ->update(['vendor_status' => 'approved']);

        // Menus no longer wait on their own. Rejected ones stay hidden until the vendor saves them again.
        DB::table('recommended_vendors')->whereNotNull('user_id')->where('status', 'pending')->update(['status' => 'approved']);

        DB::table('quotes')->whereNotNull('recommended_vendor_id')->orderBy('id')->get(['id', 'recommended_vendor_id'])
            ->each(fn (object $quote) => DB::table('quote_menus')->insert([
                'quote_id' => $quote->id,
                'recommended_vendor_id' => $quote->recommended_vendor_id,
            ]));

        Schema::table('quotes', function (Blueprint $table) {
            $table->dropConstrainedForeignId('recommended_vendor_id');
        });
    }

    /**
     * Keeps the first menu of each quote and the first review row of each order.
     */
    public function down(): void
    {
        Schema::table('quotes', function (Blueprint $table) {
            $table->foreignId('recommended_vendor_id')->nullable()->after('vendor_need_id')->constrained()->nullOnDelete();
        });

        DB::table('quote_menus')->orderBy('id')->get()->unique('quote_id')
            ->each(fn (object $menu) => DB::table('quotes')->where('id', $menu->quote_id)->update(['recommended_vendor_id' => $menu->recommended_vendor_id]));

        $keep = DB::table('vendor_reviews')->whereNotNull('quote_id')->selectRaw('min(id) as id')->groupBy('quote_id')->pluck('id');
        DB::table('vendor_reviews')->whereNotNull('quote_id')->whereNotIn('id', $keep)->delete();

        Schema::table('vendor_reviews', function (Blueprint $table) {
            $table->dropUnique(['quote_id', 'recommended_vendor_id']);
            $table->unique('quote_id');
        });

        Schema::dropIfExists('quote_menus');

        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['vendor_status']);
            $table->dropColumn(['vendor_status', 'vendor_note']);
        });
    }
};
