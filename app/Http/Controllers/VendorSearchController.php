<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\VendorNeed;
use App\Services\Gemini\VendorFinder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class VendorSearchController extends Controller
{
    /**
     * Search the web for vendors that could fulfil the need.
     */
    public function store(Request $request, Event $event, VendorNeed $vendorNeed, VendorFinder $finder): JsonResponse
    {
        Gate::authorize('update', $event);

        $validated = $request->validate([
            'keywords' => ['nullable', 'string', 'max:200'],
        ]);

        $result = $finder->find($vendorNeed, $validated['keywords'] ?? null);

        return response()->json($result);
    }
}
