<?php

namespace App\Http\Controllers;

use App\Enums\VendorStatus;
use App\Http\Requests\OwnVendorRequest;
use App\Models\RecommendedVendor;
use App\Models\User;
use App\Services\Gemini\MenuExtractor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

/**
 * The menus a vendor account lists. One account is one vendor. The admin approves the account once; after that,
 * new and changed menus show to committees right away.
 */
class OwnVendorController extends Controller
{
    public const MAX_MENU_FILE_KILOBYTES = 10_240;

    public function store(OwnVendorRequest $request): RedirectResponse
    {
        $menu = new RecommendedVendor($request->validated());
        $menu->forceFill(['user_id' => $request->user()->id, 'status' => VendorStatus::Approved])->save();

        return back()->with('success', $this->savedMessage($request->user()));
    }

    /**
     * Save the menus the vendor kept from an uploaded menu file, all at once.
     */
    public function storeMany(Request $request): RedirectResponse
    {
        Gate::authorize('own-vendors');

        $rules = collect((new OwnVendorRequest)->rules())
            ->mapWithKeys(fn (array $rule, string $field): array => ["menus.*.{$field}" => $rule])
            ->all();
        $data = $request->validate(['menus' => ['required', 'array', 'min:1', 'max:'.MenuExtractor::MAX_MENUS], ...$rules]);

        DB::transaction(fn () => collect($data['menus'])->each(fn (array $fields) => (new RecommendedVendor($fields))
            ->forceFill(['user_id' => $request->user()->id, 'status' => VendorStatus::Approved])
            ->save()));

        return back()->with('success', $this->savedMessage($request->user(), count($data['menus'])));
    }

    /**
     * Read a menu file (PDF or photo) with Gemini. Nothing is saved: the vendor checks the menus first.
     */
    public function extract(Request $request, MenuExtractor $extractor): JsonResponse
    {
        Gate::authorize('own-vendors');

        $request->validate([
            'menu' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:'.self::MAX_MENU_FILE_KILOBYTES],
        ]);

        $file = $request->file('menu');

        return response()->json([
            'menus' => $extractor->extract((string) file_get_contents($file->getRealPath()), (string) $file->getMimeType()),
        ]);
    }

    public function update(OwnVendorRequest $request, RecommendedVendor $vendor): RedirectResponse
    {
        $this->ownedBy($request, $vendor);

        $vendor->fill($request->validated())->forceFill(['status' => VendorStatus::Approved, 'admin_note' => null])->save();

        return back()->with('success', $this->savedMessage($request->user()));
    }

    public function destroy(Request $request, RecommendedVendor $vendor): RedirectResponse
    {
        $this->ownedBy($request, $vendor);

        $vendor->delete();

        return back()->with('success', 'Menu deleted.');
    }

    /**
     * Someone else's menu does not exist as far as this account is concerned.
     */
    private function ownedBy(Request $request, RecommendedVendor $vendor): void
    {
        abort_unless($vendor->user_id === $request->user()->id, 404);
    }

    /**
     * A rejected vendor that changes its menus sends the account back to the admin.
     */
    private function savedMessage(User $vendor, int $count = 1): string
    {
        if ($vendor->vendor_status === VendorStatus::Rejected) {
            $vendor->forceFill(['vendor_status' => VendorStatus::Pending, 'vendor_note' => null])->save();
        }

        $saved = $count === 1 ? 'Menu saved.' : "{$count} menus saved.";

        return $vendor->isApprovedVendor()
            ? "{$saved} Committees see it now."
            : "{$saved} Committees see your menus once the admin approves your account.";
    }
}
