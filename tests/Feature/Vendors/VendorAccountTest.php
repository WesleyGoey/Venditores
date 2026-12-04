<?php

use App\Enums\VendorStatus;
use App\Models\Event;
use App\Models\RecommendedVendor;
use App\Models\User;
use App\Models\VendorNeed;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;

$listing = fn (array $overrides = []): array => [
    'name' => 'Dapur Nusantara',
    'category' => 'Catering',
    'description' => 'Lunch boxes and buffet.',
    'contact' => '0812-0000-0001',
    'website' => 'https://example.com',
    'price_estimate' => 40_000,
    'unit' => 'box',
    ...$overrides,
];

describe('signing up', function () {
    test('a vendor account is created when the account type is vendor', function () {
        Http::preventStrayRequests();
        Http::fake(['supabase.test/auth/v1/signup*' => Http::response(['id' => '7f0c3a4e-1111-4b2c-9d3e-5f6a7b8c9d0e'])]);

        $this->post('/register', [
            'company_name' => 'Dapur Nusantara',
            'vendor_contact' => '0812-0000-0001',
            'name' => 'Sari Wulandari',
            'email' => 'dapur@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'account_type' => 'vendor',
        ]);

        expect(User::where('email', 'dapur@example.com')->sole())
            ->is_vendor->toBeTrue()
            ->company_name->toBe('Dapur Nusantara')
            ->displayName()->toBe('Dapur Nusantara');
        Http::assertSent(fn (Request $request): bool => str_contains($request->url(), 'signup'));
    });

    test('an account is a regular user unless it asks to be a vendor', function () {
        Http::preventStrayRequests();
        Http::fake(['supabase.test/auth/v1/signup*' => Http::response(['id' => '7f0c3a4e-1111-4b2c-9d3e-5f6a7b8c9d0e'])]);

        $this->post('/register', [
            'name' => 'Committee Member',
            'email' => 'member@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
        ]);

        expect(User::where('email', 'member@example.com')->sole()->is_vendor)->toBeFalse();
    });

    test('a vendor account needs a company name, and a regular account never keeps one', function () {
        Http::preventStrayRequests();
        Http::fake(['supabase.test/auth/v1/signup*' => Http::response(['id' => '7f0c3a4e-1111-4b2c-9d3e-5f6a7b8c9d0e'])]);

        $this->post('/register', [
            'name' => 'Sari Wulandari',
            'email' => 'dapur@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'account_type' => 'vendor',
        ])->assertSessionHasErrors('company_name');

        $this->post('/register', [
            'company_name' => 'Not A Company',
            'name' => 'Committee Member',
            'email' => 'member@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
        ]);

        expect(User::where('email', 'member@example.com')->sole())
            ->company_name->toBeNull()
            ->displayName()->toBe('Committee Member');
    });

    test('a vendor gives its contact once when it signs up, and a regular account never keeps one', function () {
        Http::preventStrayRequests();
        Http::fake(['supabase.test/auth/v1/signup*' => Http::response(['id' => '7f0c3a4e-1111-4b2c-9d3e-5f6a7b8c9d0e'])]);
        $vendor = fn (array $fields): array => [
            'company_name' => 'Dapur Nusantara',
            'name' => 'Sari Wulandari',
            'email' => 'dapur@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'account_type' => 'vendor',
            ...$fields,
        ];

        $this->post('/register', $vendor(['vendor_website' => 'not a link']))->assertSessionHasErrors(['vendor_contact', 'vendor_website']);
        $this->assertGuest();

        $this->post('/register', $vendor(['vendor_contact' => '0812-0000-0001', 'vendor_website' => 'https://instagram.com/dapur']));

        expect(User::where('email', 'dapur@example.com')->sole())
            ->vendor_contact->toBe('0812-0000-0001')
            ->vendor_website->toBe('https://instagram.com/dapur');

        auth()->logout();
        $this->post('/register', [
            'vendor_contact' => '0812-9999',
            'name' => 'Committee Member',
            'email' => 'member@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
        ]);

        expect(User::where('email', 'member@example.com')->sole()->vendor_contact)->toBeNull();
    });

    test('an unknown account type is rejected', function () {
        $this->post('/register', [
            'name' => 'Someone',
            'email' => 'someone@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'account_type' => 'admin',
        ])->assertSessionHasErrors('account_type');
    });
});

describe('listing a vendor', function () use ($listing) {
    test('a new vendor account waits for the admin', function () {
        Http::preventStrayRequests();
        Http::fake(['supabase.test/auth/v1/signup*' => Http::response(['id' => '7f0c3a4e-1111-4b2c-9d3e-5f6a7b8c9d0e'])]);

        $this->post('/register', [
            'company_name' => 'Dapur Nusantara',
            'vendor_contact' => '0812-0000-0001',
            'name' => 'Sari Wulandari',
            'email' => 'dapur@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'account_type' => 'vendor',
        ]);

        expect(User::where('email', 'dapur@example.com')->sole()->vendor_status)->toBe(VendorStatus::Pending);
    });

    test('a menu of an approved vendor shows to users right away', function () use ($listing) {
        $owner = User::factory()->vendor()->create();

        $this->actingAs($owner)
            ->post(route('my-vendors.store'), $listing())
            ->assertRedirect();

        $vendor = RecommendedVendor::sole();
        expect($vendor->user_id)->toBe($owner->id)
            ->and($vendor->unit)->toBe('box');

        $this->actingAs(User::factory()->create())
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page->has('vendors', 1));
    });

    test('menus of a vendor that is not approved stay hidden from users', function () use ($listing) {
        $this->actingAs(User::factory()->pendingVendor()->create())
            ->post(route('my-vendors.store'), [...$listing(), 'status' => 'approved', 'user_id' => 999]);

        expect(RecommendedVendor::sole()->owner->vendor_status)->toBe(VendorStatus::Pending);

        $this->actingAs(User::factory()->create())
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page->has('vendors', 0));
    });

    test('a vendor saves several menus at once', function () use ($listing) {
        $owner = User::factory()->vendor()->create();

        $this->actingAs($owner)
            ->post(route('my-vendors.store-many'), ['menus' => [$listing(), $listing(['name' => 'Es Teh', 'price_estimate' => 5_000, 'unit' => 'cup'])]])
            ->assertSessionHasNoErrors();

        expect($owner->ownedVendors()->pluck('name')->sort()->values()->all())->toBe(['Dapur Nusantara', 'Es Teh']);

        $this->actingAs($owner)
            ->post(route('my-vendors.store-many'), ['menus' => [$listing(['category' => 'Not A Category'])]])
            ->assertSessionHasErrors('menus.0.category');
    });

    test('a vendor reads a menu file with AI, and nothing is saved until the vendor checks it', function () {
        config(['services.gemini.key' => 'test-key']);
        Http::fake(['*generativelanguage.googleapis.com/*' => Http::response(['candidates' => [['content' => ['parts' => [['text' => json_encode(['menus' => [
            ['name' => 'Nasi Box Ayam', 'category' => 'Catering', 'description' => null, 'price' => 25000, 'unit' => null],
            ['name' => '  ', 'category' => 'Catering', 'description' => null, 'price' => null, 'unit' => null],
        ]])]]]]]])]);

        $this->actingAs(User::factory()->vendor()->create())
            ->postJson(route('my-vendors.extract'), ['menu' => UploadedFile::fake()->create('menu.pdf', 100, 'application/pdf')])
            ->assertOk()
            ->assertExactJson(['menus' => [
                ['name' => 'Nasi Box Ayam', 'category' => 'Catering', 'description' => null, 'price_estimate' => 25000, 'unit' => 'item'],
            ]]);

        expect(RecommendedVendor::count())->toBe(0);
    });

    test('a rejected vendor that saves a menu goes back to the admin', function () use ($listing) {
        $owner = User::factory()->vendor()->create(['vendor_status' => VendorStatus::Rejected, 'vendor_note' => 'Add prices.']);

        $this->actingAs($owner)->post(route('my-vendors.store'), $listing());

        expect($owner->refresh())
            ->vendor_status->toBe(VendorStatus::Pending)
            ->vendor_note->toBeNull();
    });

    test('regular users and the admin cannot list vendors through a vendor account', function () use ($listing) {
        $this->actingAs(User::factory()->create())->post(route('my-vendors.store'), $listing())->assertForbidden();
        $this->actingAs(User::factory()->admin()->create())->post(route('my-vendors.store'), $listing())->assertForbidden();

        expect(RecommendedVendor::count())->toBe(0);
    });

    test('editing a menu that was rejected on its own shows it again and clears the old note', function () use ($listing) {
        $owner = User::factory()->vendor()->create();
        $vendor = RecommendedVendor::factory()->create([
            'user_id' => $owner->id,
            'status' => VendorStatus::Rejected,
            'admin_note' => 'No contact details.',
        ]);

        $this->actingAs($owner)
            ->patch(route('my-vendors.update', $vendor), $listing(['name' => 'Dapur Baru']))
            ->assertRedirect();

        expect($vendor->refresh())
            ->name->toBe('Dapur Baru')
            ->status->toBe(VendorStatus::Approved)
            ->admin_note->toBeNull();
    });

    test('an edited menu of an approved vendor stays in the user directory', function () use ($listing) {
        $owner = User::factory()->vendor()->create();
        $vendor = RecommendedVendor::factory()->create(['user_id' => $owner->id]);

        $this->actingAs($owner)->patch(route('my-vendors.update', $vendor), $listing());

        $this->actingAs(User::factory()->create())
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page->has('vendors', 1));
    });

    test('a vendor account cannot edit or delete another account\'s vendor', function () use ($listing) {
        $vendor = RecommendedVendor::factory()->pending()->create();
        $stranger = User::factory()->vendor()->create();

        $this->actingAs($stranger)->patch(route('my-vendors.update', $vendor), $listing())->assertNotFound();
        $this->actingAs($stranger)->delete(route('my-vendors.destroy', $vendor))->assertNotFound();

        expect($vendor->fresh())->not->toBeNull();
    });

    test('a vendor account can delete its own vendor', function () {
        $owner = User::factory()->vendor()->create();
        $vendor = RecommendedVendor::factory()->create(['user_id' => $owner->id]);

        $this->actingAs($owner)->delete(route('my-vendors.destroy', $vendor))->assertRedirect();

        expect($vendor->fresh())->toBeNull();
    });
});

describe('what users see', function () {
    test('only approved vendors reach the directory and the vendor picker', function () {
        RecommendedVendor::factory()->create(['name' => 'Approved Hall']);
        RecommendedVendor::factory()->pending()->create(['name' => 'Waiting Hall']);
        RecommendedVendor::factory()->create(['name' => 'Rejected Hall', 'user_id' => User::factory()->vendor()->state(['vendor_status' => VendorStatus::Rejected])]);
        RecommendedVendor::factory()->create(['name' => 'Rejected Menu', 'user_id' => User::factory()->vendor(), 'status' => VendorStatus::Rejected]);
        $need = VendorNeed::factory()->for(Event::factory())->create();

        $user = $need->event->user;

        $this->actingAs($user)
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page->has('vendors', 1)->where('vendors.0.name', 'Approved Hall'));

        $this->actingAs($user)
            ->get(route('events.vendor-needs.show', [$need->event, $need]))
            ->assertInertia(fn (Assert $page) => $page->has('recommendedVendors', 1)->where('recommendedVendors.0.name', 'Approved Hall'));
    });

    test('a vendor that is not approved cannot be reviewed', function () {
        $vendor = RecommendedVendor::factory()->pending()->create();

        $this->actingAs(User::factory()->create())
            ->put(route('vendors.review.store', $vendor), ['rating' => 5])
            ->assertNotFound();

        expect($vendor->reviews()->count())->toBe(0);
    });

    test('a vendor account cannot write reviews', function () {
        $vendor = RecommendedVendor::factory()->create();

        $this->actingAs(User::factory()->vendor()->create())
            ->put(route('vendors.review.store', $vendor), ['rating' => 5])
            ->assertForbidden();
    });

    test('vendor accounts are sent to their vendors instead of the committee screens', function () {
        $owner = User::factory()->vendor()->create();

        $this->actingAs($owner)->get(route('events.index'))->assertRedirect(route('vendors.index'));
        $this->actingAs($owner)->get(route('events.index'))->assertRedirect(route('vendors.index'));
        $this->actingAs($owner)->get(route('history'))->assertRedirect(route('vendors.index'));
    });
});

describe('the vendor account page', function () {
    test('a vendor account sees its own approval status and the admin note', function () {
        $owner = User::factory()->vendor()->create(['vendor_status' => VendorStatus::Rejected, 'vendor_note' => 'Add prices.']);

        $this->actingAs($owner)
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('account.status', 'rejected')
                ->where('account.note', 'Add prices.'));
    });

    test('a vendor account sees only its own vendors, with status, note and reviews', function () {
        $owner = User::factory()->vendor()->create();
        $mine = RecommendedVendor::factory()->create(['user_id' => $owner->id, 'name' => 'Dapur Nusantara']);
        $mine->reviews()->create(['user_id' => User::factory()->create()->id, 'rating' => 4, 'comment' => 'Tasty.']);
        $mine->reviews()->create(['user_id' => User::factory()->create()->id, 'rating' => 5]);
        RecommendedVendor::factory()->create(['user_id' => $owner->id, 'status' => VendorStatus::Rejected, 'admin_note' => 'Add a contact.']);
        RecommendedVendor::factory()->create(['name' => 'Somebody Else']);

        $this->actingAs($owner)
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('vendors/mine')
                ->has('vendors', 2)
                ->where('vendors', fn ($vendors) => collect($vendors)->pluck('name')->doesntContain('Somebody Else'))
                ->where('vendors', fn ($vendors) => collect($vendors)->firstWhere('name', 'Dapur Nusantara')['rating'] === 4.5)
                ->where('vendors', fn ($vendors) => collect($vendors)->firstWhere('name', 'Dapur Nusantara')['reviews_count'] === 2)
                ->where('vendors', fn ($vendors) => collect($vendors)->contains('admin_note', 'Add a contact.')));
    });
});

describe('approval by the admin', function () {
    test('the admin sees the vendor accounts waiting for approval, with their menus', function () {
        RecommendedVendor::factory()->create();
        $waiting = User::factory()->pendingVendor()->create(['company_name' => 'Dapur Nusantara']);
        RecommendedVendor::factory()->count(2)->create(['user_id' => $waiting->id]);
        User::factory()->pendingVendor()->create(['company_name' => 'Just Signed Up']);
        User::factory()->vendor()->create(['vendor_status' => VendorStatus::Rejected]);

        $this->actingAs(User::factory()->admin()->create())
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->has('vendors', 1)
                ->has('pendingVendors', 2)
                ->where('pendingVendors.0.id', $waiting->id)
                ->where('pendingVendors.0.name', 'Dapur Nusantara')
                ->has('pendingVendors.0.menus', 2)
                ->has('pendingVendors.1.menus', 0));
    });

    test('regular users never receive the approval queue', function () {
        RecommendedVendor::factory()->pending()->create();

        $this->actingAs(User::factory()->create())
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page->where('pendingVendors', null));
    });

    test('approving a vendor account shows all its menus to users', function () {
        $account = User::factory()->pendingVendor()->create();
        RecommendedVendor::factory()->count(2)->create(['user_id' => $account->id]);

        $this->actingAs(User::factory()->admin()->create())
            ->patch(route('vendor-accounts.status.update', $account), ['status' => 'approved'])
            ->assertRedirect();

        expect($account->refresh()->vendor_status)->toBe(VendorStatus::Approved);

        $this->actingAs(User::factory()->create())
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page->has('vendors', 2));
    });

    test('rejecting needs a reason that the vendor can read', function () {
        $account = User::factory()->pendingVendor()->create();
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)
            ->patch(route('vendor-accounts.status.update', $account), ['status' => 'rejected'])
            ->assertSessionHasErrors('admin_note');

        $this->actingAs($admin)
            ->patch(route('vendor-accounts.status.update', $account), ['status' => 'rejected', 'admin_note' => 'No contact details.'])
            ->assertRedirect();

        expect($account->refresh())
            ->vendor_status->toBe(VendorStatus::Rejected)
            ->vendor_note->toBe('No contact details.');
    });

    test('approving clears an earlier rejection note', function () {
        $account = User::factory()->vendor()->create(['vendor_status' => VendorStatus::Rejected, 'vendor_note' => 'Old note.']);

        $this->actingAs(User::factory()->admin()->create())
            ->patch(route('vendor-accounts.status.update', $account), ['status' => 'approved', 'admin_note' => 'ignored']);

        expect($account->refresh()->vendor_note)->toBeNull();
    });

    test('only the admin can approve, and only vendor accounts', function () {
        $account = User::factory()->pendingVendor()->create();

        $this->actingAs(User::factory()->create())->patch(route('vendor-accounts.status.update', $account), ['status' => 'approved'])->assertForbidden();
        $this->actingAs($account)->patch(route('vendor-accounts.status.update', $account), ['status' => 'approved'])->assertForbidden();
        $this->actingAs(User::factory()->admin()->create())
            ->patch(route('vendor-accounts.status.update', User::factory()->create()), ['status' => 'approved'])
            ->assertNotFound();

        expect($account->refresh()->vendor_status)->toBe(VendorStatus::Pending);
    });
});

describe('telling vendors apart', function () {
    test('everyone sees which vendor account manages a recommended vendor', function () {
        $owner = User::factory()->vendor()->create(['name' => 'Budi Owner']);
        RecommendedVendor::factory()->create(['user_id' => $owner->id]);
        RecommendedVendor::factory()->create();

        $this->actingAs(User::factory()->admin()->create())
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('vendors', fn ($vendors) => collect($vendors)->pluck('owner')->filter()->values()->all() === ['Budi Owner']));

        $this->actingAs(User::factory()->create())
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('vendors', fn ($vendors) => collect($vendors)->pluck('owner')->filter()->values()->all() === ['Budi Owner']));
    });

    test('a vendor account never reads the reviews of another vendor that has the same name', function () {
        $owner = User::factory()->vendor()->create();
        RecommendedVendor::factory()->pending()->create(['user_id' => $owner->id, 'name' => 'Dian Catering']);
        $adminAdded = RecommendedVendor::factory()->create(['name' => 'Dian Catering']);
        $adminAdded->reviews()->create(['user_id' => User::factory()->create()->id, 'rating' => 5, 'comment' => 'Great.']);

        $this->actingAs($owner)
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('vendors.0.reviews_count', 0)
                ->where('vendors.0.rating', null)
                ->where('vendors.0.reviews', []));
    });
});

describe('contact on the vendor account', function () use ($listing) {
    test('every menu of a vendor account shows the account contact, and a menu the admin added keeps its own', function () {
        $owner = User::factory()->vendor()->create(['vendor_contact' => '0812-1111', 'vendor_website' => 'https://instagram.com/dapur']);
        RecommendedVendor::factory()->count(2)->create(['user_id' => $owner->id, 'contact' => 'old menu contact', 'website' => null]);
        RecommendedVendor::factory()->create(['contact' => '0813-2222', 'website' => 'https://hall.example.com']);
        $need = VendorNeed::factory()->create();

        $contacts = fn ($vendors): array => collect($vendors)->map(fn ($menu): array => [$menu['contact'], $menu['website']])->sort()->values()->all();
        $expected = [['0812-1111', 'https://instagram.com/dapur'], ['0812-1111', 'https://instagram.com/dapur'], ['0813-2222', 'https://hall.example.com']];

        $this->actingAs(User::factory()->create())
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page->where('vendors', fn ($vendors) => $contacts($vendors) === $expected));

        $this->actingAs($need->event->user)
            ->get(route('events.vendor-needs.show', [$need->event, $need]))
            ->assertInertia(fn (Assert $page) => $page->where('recommendedVendors', fn ($vendors) => $contacts($vendors) === $expected));
    });

    test('the admin sees how to reach a vendor that waits for verification', function () {
        User::factory()->pendingVendor()->create(['vendor_contact' => '0812-1111', 'vendor_website' => 'https://instagram.com/dapur']);

        $this->actingAs(User::factory()->admin()->create())
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('pendingVendors.0.contact', '0812-1111')
                ->where('pendingVendors.0.website', 'https://instagram.com/dapur'));
    });

    test('a vendor menu does not take a contact of its own', function () use ($listing) {
        $owner = User::factory()->vendor()->create(['vendor_contact' => '0812-1111']);

        $this->actingAs($owner)->post(route('my-vendors.store'), $listing(['contact' => 'menu contact', 'website' => 'https://menu.example.com']));

        $menu = RecommendedVendor::sole();
        expect($menu)
            ->contact->toBeNull()
            ->website->toBeNull()
            ->and($menu->listing()['contact'])->toBe('0812-1111');
    });

    test('the admin editing a vendor account menu leaves the contact to the account', function () use ($listing) {
        $menu = RecommendedVendor::factory()->create(['user_id' => User::factory()->vendor(), 'contact' => null]);

        $this->actingAs(User::factory()->admin()->create())
            ->patch(route('vendors.update', $menu), $listing(['name' => 'Renamed', 'contact' => 'admin typed']))
            ->assertRedirect();

        expect($menu->refresh())
            ->name->toBe('Renamed')
            ->contact->toBeNull();
    });
});

describe('menu order', function () use ($listing) {
    test('a vendor puts its menus in order, and committees see that order', function () {
        $owner = User::factory()->vendor()->create();
        [$first, $second, $third] = collect(['Nasi Box', 'Snack Box', 'Tumpeng'])
            ->map(fn (string $name, int $position) => RecommendedVendor::factory()->create(['user_id' => $owner->id, 'name' => $name, 'position' => $position]))
            ->all();

        $this->actingAs($owner)
            ->put(route('my-vendors.reorder'), ['ids' => [$third->id, $first->id, $second->id]])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->actingAs($owner)
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page->where('vendors', fn ($vendors) => collect($vendors)->pluck('name')->all() === ['Tumpeng', 'Nasi Box', 'Snack Box']));

        $this->actingAs(User::factory()->create())
            ->get(route('vendors.index'))
            ->assertInertia(fn (Assert $page) => $page->where('vendors', fn ($vendors) => collect($vendors)->pluck('name')->all() === ['Tumpeng', 'Nasi Box', 'Snack Box']));
    });

    test('a new menu goes to the end of the list', function () use ($listing) {
        $owner = User::factory()->vendor()->create();
        RecommendedVendor::factory()->create(['user_id' => $owner->id, 'position' => 4]);

        $this->actingAs($owner)->post(route('my-vendors.store'), $listing(['name' => 'Newest']));

        expect(RecommendedVendor::where('name', 'Newest')->sole()->position)->toBe(5);
    });

    test('the order must hold every menu of the account once, and only its own', function () {
        $owner = User::factory()->vendor()->create();
        $mine = RecommendedVendor::factory()->count(2)->create(['user_id' => $owner->id]);
        $other = RecommendedVendor::factory()->create(['position' => 7]);

        $this->actingAs($owner)->put(route('my-vendors.reorder'), ['ids' => [$mine[0]->id]])->assertSessionHasErrors('ids');
        $this->actingAs($owner)->put(route('my-vendors.reorder'), ['ids' => [$mine[0]->id, $other->id]])->assertSessionHasErrors('ids.1');
        $this->actingAs($owner)->put(route('my-vendors.reorder'), ['ids' => [$mine[0]->id, $mine[0]->id]])->assertSessionHasErrors('ids.0');

        expect($other->refresh()->position)->toBe(7);
    });

    test('only vendor accounts order menus', function () {
        $menu = RecommendedVendor::factory()->create();

        $this->actingAs(User::factory()->create())->put(route('my-vendors.reorder'), ['ids' => [$menu->id]])->assertForbidden();
        $this->actingAs(User::factory()->admin()->create())->put(route('my-vendors.reorder'), ['ids' => [$menu->id]])->assertForbidden();
    });
});
