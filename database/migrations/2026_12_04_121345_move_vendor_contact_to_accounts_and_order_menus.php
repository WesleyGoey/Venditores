<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A vendor account gives its contact and link once, when it signs up, instead of on every menu.
 * It also puts its menus in the order committees see them.
 *
 * The menu columns stay: menus the admin added before vendor accounts existed still keep their own contact.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('vendor_contact')->nullable()->after('vendor_note');
            $table->string('vendor_website')->nullable()->after('vendor_contact');
        });

        Schema::table('recommended_vendors', function (Blueprint $table) {
            $table->unsignedInteger('position')->default(0)->after('unit');
        });

        // An existing account takes the first contact and link it typed on a menu, and its menus keep the order it saw: newest first.
        DB::table('users')->where('is_vendor', true)->orderBy('id')->pluck('id')->each(function (int $accountId): void {
            $menus = DB::table('recommended_vendors')->where('user_id', $accountId)->orderByDesc('created_at')->orderByDesc('id')->get(['id', 'contact', 'website']);

            DB::table('users')->where('id', $accountId)->update([
                'vendor_contact' => $menus->sortBy('id')->firstWhere('contact', '!=', null)?->contact,
                'vendor_website' => $menus->sortBy('id')->firstWhere('website', '!=', null)?->website,
            ]);

            $menus->values()->each(fn (object $menu, int $position) => DB::table('recommended_vendors')->where('id', $menu->id)->update(['position' => $position]));
        });
    }

    public function down(): void
    {
        Schema::table('recommended_vendors', function (Blueprint $table) {
            $table->dropColumn('position');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['vendor_contact', 'vendor_website']);
        });
    }
};
