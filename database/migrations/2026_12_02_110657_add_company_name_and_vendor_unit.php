<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A vendor account signs up with its company name, and each menu it lists has a price per unit with its unit.
 * Both columns are nullable, so existing accounts and vendors keep working until someone fills them in.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('company_name')->nullable()->after('name');
        });

        Schema::table('recommended_vendors', function (Blueprint $table) {
            $table->string('unit', 50)->nullable()->after('price_estimate');
        });
    }

    public function down(): void
    {
        Schema::table('recommended_vendors', function (Blueprint $table) {
            $table->dropColumn('unit');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('company_name');
        });
    }
};
