<?php

use App\Enums\ProcurementStatus;
use App\Enums\QuoteStatus;
use App\Models\Quote;
use App\Models\RecommendedVendor;
use App\Models\User;
use App\Models\VendorNeed;

test('adding a quote records it and moves a not started need to finding vendors', function () {
    $need = VendorNeed::factory()->create();

    $this->actingAs($need->event->user)
        ->post(route('events.vendor-needs.quotes.store', [$need->event, $need]), [
            'vendor_name' => 'PT Suara Jaya',
            'vendor_contact' => '0812000000',
            'price' => 9_000_000,
            'notes' => 'Includes operator',
        ])
        ->assertSessionHasNoErrors();

    expect($need->quotes()->sole())
        ->vendor_name->toBe('PT Suara Jaya')
        ->price->toBe(9_000_000)
        ->status->toBe(QuoteStatus::Pending)
        ->and($need->refresh()->procurement_status)->toBe(ProcurementStatus::Searching);
});

test('adding a quote does not move a need that already has a chosen vendor', function () {
    $need = VendorNeed::factory()->create();
    Quote::factory()->for($need)->create(['status' => QuoteStatus::Accepted]);
    $need->syncProcurementStatus();

    $this->actingAs($need->event->user)
        ->post(route('events.vendor-needs.quotes.store', [$need->event, $need]), [
            'vendor_name' => 'Backup vendor',
            'price' => 1_000_000,
        ]);

    expect($need->refresh()->procurement_status)->toBe(ProcurementStatus::Deal);
});

test('it rejects a quote without vendor name or price', function () {
    $need = VendorNeed::factory()->create();

    $this->actingAs($need->event->user)
        ->post(route('events.vendor-needs.quotes.store', [$need->event, $need]), [])
        ->assertSessionHasErrors(['vendor_name', 'price']);
});

test('accepting a quote marks the need as a deal', function () {
    $quote = Quote::factory()->create();
    $need = $quote->vendorNeed;

    $this->actingAs($need->event->user)
        ->patch(route('events.vendor-needs.quotes.update', [$need->event, $need, $quote]), ['status' => 'accepted'])
        ->assertSessionHasNoErrors();

    expect($quote->refresh()->status)->toBe(QuoteStatus::Accepted)
        ->and($need->refresh()->procurement_status)->toBe(ProcurementStatus::Deal);
});

test('changing the price of a scored quote recalculates its match score', function () {
    $need = VendorNeed::factory()->create(['allocated_budget' => 10_000_000]);
    $quote = Quote::factory()->for($need)->create([
        'price' => 10_000_000,
        'spec_score' => 70,
        'budget_score' => 70,
        'match_score' => 70,
    ]);

    $this->actingAs($need->event->user)
        ->patch(route('events.vendor-needs.quotes.update', [$need->event, $need, $quote]), ['price' => 11_000_000]);

    expect($quote->refresh())
        ->budget_score->toBe(50)
        ->match_score->toBe(62);
});

test('it returns 404 for a quote of a different need', function () {
    $quote = Quote::factory()->create();
    $otherNeed = VendorNeed::factory()->for($quote->vendorNeed->event)->create();

    $this->actingAs($otherNeed->event->user)
        ->delete(route('events.vendor-needs.quotes.destroy', [$otherNeed->event, $otherNeed, $quote]))
        ->assertNotFound();

    $this->assertModelExists($quote);
});

test('other users cannot add quotes', function () {
    $need = VendorNeed::factory()->create();

    $this->actingAs(User::factory()->create())
        ->post(route('events.vendor-needs.quotes.store', [$need->event, $need]), [
            'vendor_name' => 'Intruder',
            'price' => 1,
        ])
        ->assertNotFound();

    expect($need->quotes()->count())->toBe(0);
});

test('it deletes a quote', function () {
    $quote = Quote::factory()->create();
    $need = $quote->vendorNeed;

    $this->actingAs($need->event->user)
        ->delete(route('events.vendor-needs.quotes.destroy', [$need->event, $need, $quote]));

    $this->assertModelMissing($quote);
});

test('un-choosing the only chosen quote steps the need back to finding vendors', function () {
    $quote = Quote::factory()->create(['status' => QuoteStatus::Accepted]);
    $need = $quote->vendorNeed;
    $need->update(['procurement_status' => ProcurementStatus::Deal]);

    $this->actingAs($need->event->user)
        ->patch(route('events.vendor-needs.quotes.update', [$need->event, $need, $quote]), ['status' => 'pending']);

    expect($need->refresh()->procurement_status)->toBe(ProcurementStatus::Searching);
});

test('a need whose quotes are all declined is still finding vendors', function () {
    $quote = Quote::factory()->create(['status' => QuoteStatus::Pending]);
    $need = $quote->vendorNeed;
    $need->update(['procurement_status' => ProcurementStatus::Searching]);

    $this->actingAs($need->event->user)
        ->patch(route('events.vendor-needs.quotes.update', [$need->event, $need, $quote]), ['status' => 'rejected']);

    expect($need->refresh()->procurement_status)->toBe(ProcurementStatus::Searching);
});

test('deleting the chosen quote steps the need back to finding vendors when other offers are left', function () {
    $quote = Quote::factory()->create(['status' => QuoteStatus::Accepted]);
    $need = $quote->vendorNeed;
    Quote::factory()->for($need)->create(['status' => QuoteStatus::Pending]);
    $need->update(['procurement_status' => ProcurementStatus::Deal]);

    $this->actingAs($need->event->user)
        ->delete(route('events.vendor-needs.quotes.destroy', [$need->event, $need, $quote]));

    expect($need->refresh()->procurement_status)->toBe(ProcurementStatus::Searching);
});

test('deleting the last quote steps the need back to not started', function () {
    $quote = Quote::factory()->create(['status' => QuoteStatus::Accepted]);
    $need = $quote->vendorNeed;
    $need->update(['procurement_status' => ProcurementStatus::Deal]);

    $this->actingAs($need->event->user)
        ->delete(route('events.vendor-needs.quotes.destroy', [$need->event, $need, $quote]));

    expect($need->refresh()->procurement_status)->toBe(ProcurementStatus::Drafting);
});

test('choosing a quote sends the quote chosen before back to pending', function () {
    $need = VendorNeed::factory()->create(['procurement_status' => ProcurementStatus::Deal]);
    $before = Quote::factory()->for($need)->create(['status' => QuoteStatus::Accepted]);
    $now = Quote::factory()->for($need)->create(['status' => QuoteStatus::Pending]);
    $otherNeed = Quote::factory()->for(VendorNeed::factory()->for($need->event))->create(['status' => QuoteStatus::Accepted]);

    $this->actingAs($need->event->user)
        ->patch(route('events.vendor-needs.quotes.update', [$need->event, $need, $now]), ['status' => QuoteStatus::Accepted->value])
        ->assertSessionHasNoErrors();

    expect($now->refresh()->status)->toBe(QuoteStatus::Accepted)
        ->and($before->refresh()->status)->toBe(QuoteStatus::Pending)
        ->and($otherNeed->refresh()->status)->toBe(QuoteStatus::Accepted);
});

test('a quote added as accepted becomes the only chosen quote of the need', function () {
    $need = VendorNeed::factory()->create();
    $before = Quote::factory()->for($need)->create(['status' => QuoteStatus::Accepted]);

    $this->actingAs($need->event->user)
        ->post(route('events.vendor-needs.quotes.store', [$need->event, $need]), [
            'vendor_name' => 'New vendor',
            'price' => 1_000_000,
            'status' => QuoteStatus::Accepted->value,
        ]);

    expect($before->refresh()->status)->toBe(QuoteStatus::Pending)
        ->and($need->quotes()->where('status', QuoteStatus::Accepted->value)->count())->toBe(1);
});

test('a quote added from several menus of a registered vendor stays linked to them, and renaming it drops the link', function () {
    $need = VendorNeed::factory()->create();
    $owner = User::factory()->vendor()->create(['company_name' => 'Dapur Nusantara']);
    $menus = RecommendedVendor::factory()->count(2)->create(['user_id' => $owner->id]);

    $this->actingAs($need->event->user)
        ->post(route('events.vendor-needs.quotes.store', [$need->event, $need]), [
            'menu_ids' => $menus->modelKeys(),
            'vendor_name' => 'Dapur Nusantara',
            'price' => 5_000_000,
        ])
        ->assertSessionHasNoErrors();

    $quote = $need->quotes()->sole();
    expect($quote->menus->modelKeys())->toEqualCanonicalizing($menus->modelKeys());

    $this->actingAs($need->event->user)
        ->patch(route('events.vendor-needs.quotes.update', [$need->event, $need, $quote]), ['vendor_name' => 'Dapur Lain']);

    expect($quote->refresh()->menus)->toBeEmpty();
});

test('a quote cannot link to menus of a vendor the admin has not approved', function () {
    $need = VendorNeed::factory()->create();

    $this->actingAs($need->event->user)
        ->post(route('events.vendor-needs.quotes.store', [$need->event, $need]), [
            'menu_ids' => [RecommendedVendor::factory()->pending()->create()->id],
            'vendor_name' => 'Pending Hall',
            'price' => 1_000_000,
        ])
        ->assertSessionHasErrors('menu_ids');
});

test('a quote cannot mix menus of two vendors', function () {
    $need = VendorNeed::factory()->create();
    $first = RecommendedVendor::factory()->create(['user_id' => User::factory()->vendor()]);
    $second = RecommendedVendor::factory()->create(['user_id' => User::factory()->vendor()]);

    $this->actingAs($need->event->user)
        ->post(route('events.vendor-needs.quotes.store', [$need->event, $need]), [
            'menu_ids' => [$first->id, $second->id],
            'vendor_name' => 'Mixed',
            'price' => 1_000_000,
        ])
        ->assertSessionHasErrors('menu_ids');
});

test('ticked menus of a vendor become one quote each, linked to their own menu', function () {
    $need = VendorNeed::factory()->create();
    $owner = User::factory()->vendor()->create(['company_name' => 'Dapur Nusantara']);
    [$rice, $snack] = RecommendedVendor::factory()->count(2)->create(['user_id' => $owner->id])->all();

    $this->actingAs($need->event->user)
        ->post(route('events.vendor-needs.menu-quotes.store', [$need->event, $need]), [
            'quotes' => [
                ['menu_id' => $rice->id, 'vendor_name' => 'Dapur Nusantara', 'price' => 2_500_000, 'notes' => 'Nasi box: 100'],
                ['menu_id' => $snack->id, 'vendor_name' => 'Dapur Nusantara', 'price' => 1_000_000, 'notes' => 'Snack box: 100'],
            ],
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    $quotes = $need->quotes()->with('menus')->orderBy('id')->get();

    expect($quotes)->toHaveCount(2)
        ->and($quotes->pluck('price')->all())->toBe([2_500_000, 1_000_000])
        ->and($quotes[0]->menus->modelKeys())->toBe([$rice->id])
        ->and($quotes[1]->menus->modelKeys())->toBe([$snack->id])
        ->and($need->refresh()->procurement_status)->toBe(ProcurementStatus::Searching);
});

test('menu quotes are refused for a menu that is not approved, and nothing is added', function () {
    $need = VendorNeed::factory()->create();
    $approved = RecommendedVendor::factory()->create(['user_id' => User::factory()->vendor()]);

    $this->actingAs($need->event->user)
        ->post(route('events.vendor-needs.menu-quotes.store', [$need->event, $need]), [
            'quotes' => [
                ['menu_id' => $approved->id, 'vendor_name' => 'Vendor', 'price' => 1_000_000],
                ['menu_id' => RecommendedVendor::factory()->pending()->create()->id, 'vendor_name' => 'Vendor', 'price' => 1_000_000],
            ],
        ])
        ->assertSessionHasErrors('quotes.1.menu_id');

    expect($need->quotes()->count())->toBe(0);
});

test('other users cannot add menu quotes to an event', function () {
    $need = VendorNeed::factory()->create();
    $menu = RecommendedVendor::factory()->create(['user_id' => User::factory()->vendor()]);

    $this->actingAs(User::factory()->create())
        ->post(route('events.vendor-needs.menu-quotes.store', [$need->event, $need]), [
            'quotes' => [['menu_id' => $menu->id, 'vendor_name' => 'Vendor', 'price' => 1_000_000]],
        ])
        ->assertNotFound();

    expect($need->quotes()->count())->toBe(0);
});
