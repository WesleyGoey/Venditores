<?php

use App\Http\Controllers\OwnVendorController;
use App\Http\Controllers\VendorController;
use App\Http\Controllers\VendorReviewController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('vendors', [VendorController::class, 'index'])->name('vendors.index');

    Route::middleware('can:manage-vendors')->group(function () {
        Route::patch('vendors/{vendor}', [VendorController::class, 'update'])->name('vendors.update');
        Route::delete('vendors/{vendor}', [VendorController::class, 'destroy'])->name('vendors.destroy');
        Route::patch('vendor-accounts/{account}/status', [VendorController::class, 'review'])->name('vendor-accounts.status.update');
    });

    // Vendor accounts list their own menus; the admin approves the account once.
    Route::middleware('can:own-vendors')->group(function () {
        Route::post('my-vendors', [OwnVendorController::class, 'store'])->name('my-vendors.store');
        Route::post('my-vendors/many', [OwnVendorController::class, 'storeMany'])->name('my-vendors.store-many');
        // Reading a menu file calls Gemini, so it shares the proposal reading limit.
        Route::post('my-vendors/extract', [OwnVendorController::class, 'extract'])
            ->middleware('throttle:ai-analysis')
            ->name('my-vendors.extract');
        Route::put('my-vendors/order', [OwnVendorController::class, 'reorder'])->name('my-vendors.reorder');
        Route::patch('my-vendors/{vendor}', [OwnVendorController::class, 'update'])->name('my-vendors.update');
        Route::delete('my-vendors/{vendor}', [OwnVendorController::class, 'destroy'])->name('my-vendors.destroy');
    });

    Route::put('vendors/{vendor}/review', [VendorReviewController::class, 'store'])->name('vendors.review.store');
    Route::delete('vendors/{vendor}/review', [VendorReviewController::class, 'destroy'])->name('vendors.review.destroy');
});
