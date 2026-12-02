<?php

use App\Http\Controllers\VendorReviewController;
use Illuminate\Support\Facades\Route;

// A review belongs to one order: a quote the user accepted in one of their completed events.
Route::middleware(['auth', 'verified'])->group(function () {
    Route::put('quotes/{quote}/review', [VendorReviewController::class, 'storeForOrder'])->name('quotes.review.store');
    Route::delete('quotes/{quote}/review', [VendorReviewController::class, 'destroyForOrder'])->name('quotes.review.destroy');
});
