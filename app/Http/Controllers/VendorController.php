<?php

namespace App\Http\Controllers;

use App\Enums\VendorStatus;
use App\Http\Requests\RecommendedVendorRequest;
use App\Models\RecommendedVendor;
use App\Models\User;
use App\Services\RealtimeNotifier;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Vendors recommended by the admin. Users read the menus of approved vendors and their reviews, the admin approves
 * each vendor account after looking at its menus, and a vendor account sees its own menus with their reviews.
 */
class VendorController extends Controller
{
    private const REVIEWS_SHOWN = 20;

    private const MENU_FIELDS = ['id', 'name', 'category', 'description', 'contact', 'website', 'price_estimate', 'unit'];

    public function index(Request $request): Response
    {
        $user = $request->user();

        if ($user->is_vendor) {
            return $this->ownVendors($user);
        }

        $vendors = $this->withReviews(RecommendedVendor::query()->approved())
            ->with('owner:id,name,company_name,email')
            ->orderByRaw('lower(category)')
            ->orderBy('name')
            ->get()
            ->map(fn (RecommendedVendor $vendor): array => [
                ...$this->reviewedRow($vendor, $user),
                // The vendor behind a menu, which groups menus into one vendor. Null when the admin added it.
                'owner' => $vendor->owner?->displayName(),
                'owner_id' => $vendor->user_id,
                'owner_email' => $user->is_admin ? $vendor->owner?->email : null,
            ]);

        return Inertia::render('vendors/index', [
            'vendors' => $vendors,
            'pendingVendors' => $user->is_admin ? $this->pendingVendors() : null,
        ]);
    }

    /**
     * The admin approves or rejects a vendor account. A rejection needs a reason the vendor can read.
     */
    public function review(Request $request, User $account): RedirectResponse
    {
        abort_unless($account->is_vendor, 404);

        $data = $request->validate([
            'status' => ['required', Rule::in([VendorStatus::Approved->value, VendorStatus::Rejected->value])],
            'admin_note' => ['nullable', 'required_if:status,rejected', 'string', 'max:500'],
        ]);

        $account->forceFill([
            'vendor_status' => $data['status'],
            'vendor_note' => $data['status'] === VendorStatus::Rejected->value ? $data['admin_note'] : null,
        ])->save();

        // Whether committees see the vendor's menus just changed, so open vendor pages refresh.
        app(RealtimeNotifier::class)->vendorsChanged();

        return back()->with('success', $data['status'] === VendorStatus::Approved->value ? 'Vendor approved. Users see its menus now.' : 'Vendor rejected. The vendor sees your note.');
    }

    public function update(RecommendedVendorRequest $request, RecommendedVendor $vendor): RedirectResponse
    {
        $vendor->update($request->validated());

        return back()->with('success', 'Menu updated.');
    }

    public function destroy(RecommendedVendor $vendor): RedirectResponse
    {
        $vendor->delete();

        return back()->with('success', 'Menu deleted.');
    }

    /**
     * Rating, review count and the latest reviews with their authors, loaded in the same query as the vendors.
     *
     * @param  Builder<RecommendedVendor>  $query
     * @return Builder<RecommendedVendor>
     */
    private function withReviews(Builder $query): Builder
    {
        return $query
            ->withAvg('reviews', 'rating')
            ->withCount('reviews')
            ->with(['reviews' => fn ($reviews) => $reviews
                ->with('user:id,name')
                ->latest()
                ->limit(self::REVIEWS_SHOWN)]);
    }

    /**
     * A menu with its rating, its reviews and the viewer's own review.
     *
     * @return array<string, mixed>
     */
    private function reviewedRow(RecommendedVendor $vendor, User $viewer): array
    {
        return [
            ...$vendor->only(self::MENU_FIELDS),
            'rating' => $vendor->reviews_avg_rating !== null ? round((float) $vendor->reviews_avg_rating, 1) : null,
            'reviews_count' => $vendor->reviews_count,
            'my_review' => $vendor->reviews
                ->firstWhere('user_id', $viewer->id)
                ?->only(['rating', 'comment']),
            'reviews' => $vendor->reviews->map(fn ($review): array => [
                'id' => $review->id,
                'user' => $review->user->name,
                'rating' => $review->rating,
                'comment' => $review->comment,
                'created_at' => $review->created_at->toDateString(),
            ])->values(),
        ];
    }

    /**
     * Vendor accounts waiting for the admin, oldest first, with every menu they listed so far.
     */
    private function pendingVendors(): array
    {
        return User::query()
            ->where('is_vendor', true)
            ->where('vendor_status', VendorStatus::Pending->value)
            ->with(['ownedVendors' => fn ($menus) => $menus->orderByRaw('lower(category)')->orderBy('name')])
            ->oldest()
            ->get()
            ->map(fn (User $account): array => [
                'id' => $account->id,
                'name' => $account->displayName(),
                'email' => $account->email,
                'registered_at' => $account->created_at->toDateString(),
                'menus' => $account->ownedVendors->map(fn (RecommendedVendor $menu): array => $menu->only(self::MENU_FIELDS))->all(),
            ])
            ->all();
    }

    /**
     * What a vendor account sees: whether the admin approved it, and its own menus with the reviews written for each one.
     * Reviews are matched by menu id, never by name, so a copied name cannot read another vendor's reviews.
     */
    private function ownVendors(User $user): Response
    {
        $vendors = $this->withReviews($user->ownedVendors()->getQuery())->latest()->get();

        return Inertia::render('vendors/mine', [
            'account' => ['status' => $user->vendor_status, 'note' => $user->vendor_note],
            'vendors' => $vendors->map(fn (RecommendedVendor $vendor): array => [
                ...$this->reviewedRow($vendor, $user),
                ...$vendor->only(['status', 'admin_note']),
                'my_review' => null,
            ])->all(),
        ]);
    }
}
