<?php

use App\Enums\EventStatus;
use App\Models\Event;
use App\Models\Quote;
use App\Models\RecommendedVendor;
use App\Models\User;
use App\Models\VendorNeed;
use App\Models\VendorReview;
use Inertia\Testing\AssertableInertia as Assert;

/** An order: a quote the user accepted in one of their events, added from a registered vendor unless $byHand. */
$order = function (User $user, string $vendorName = 'Dapur Nusantara', EventStatus $status = EventStatus::Completed, bool $byHand = false): Quote {
    $event = Event::factory()->for($user)->create(['status' => $status]);
    $vendor = $byHand ? null : (RecommendedVendor::query()->where('name', $vendorName)->first() ?? RecommendedVendor::factory()->create(['name' => $vendorName]));

    $quote = Quote::factory()->accepted()->create([
        'vendor_need_id' => VendorNeed::factory()->create(['event_id' => $event->id])->id,
        'vendor_name' => $vendorName,
    ]);
    $quote->menus()->sync($vendor ? [$vendor->id] : []);

    return $quote;
};

test('a user reviews an order once and saving again edits that review', function () use ($order) {
    $user = User::factory()->create();
    $quote = $order($user);

    $this->actingAs($user)->put(route('quotes.review.store', $quote), ['rating' => 3, 'comment' => 'Late'])->assertSessionHasNoErrors();
    $this->actingAs($user)->put(route('quotes.review.store', $quote), ['rating' => 5, 'comment' => 'On time after all']);

    expect(VendorReview::where('quote_id', $quote->id)->sole())
        ->rating->toBe(5)
        ->comment->toBe('On time after all')
        ->recommended_vendor_id->toBe($quote->menus->sole()->id);
});

test('an order of several menus rates every menu in it, and counts once for the vendor', function () {
    $user = User::factory()->create();
    $owner = User::factory()->vendor()->create(['company_name' => 'Dapur Nusantara']);
    [$rice, $tea] = RecommendedVendor::factory()->count(2)->create(['user_id' => $owner->id]);
    $event = Event::factory()->for($user)->create(['status' => EventStatus::Completed]);
    $quote = Quote::factory()->accepted()->create([
        'vendor_need_id' => VendorNeed::factory()->create(['event_id' => $event->id])->id,
        'vendor_name' => 'Dapur Nusantara',
    ]);
    $quote->menus()->sync([$rice->id, $tea->id]);

    $this->actingAs($user)->put(route('quotes.review.store', $quote), ['rating' => 4])->assertSessionHasNoErrors();

    expect($rice->reviews()->sole()->rating)->toBe(4)
        ->and($tea->reviews()->sole()->rating)->toBe(4)
        ->and(VendorReview::summariesFor(['Dapur Nusantara'])['dapur nusantara']['reviews_count'])->toBe(1);

    $this->actingAs($user)->delete(route('quotes.review.destroy', $quote));
    expect(VendorReview::count())->toBe(0);
});

test('ordering the same vendor for another event allows another review', function () use ($order) {
    $user = User::factory()->create();
    $first = $order($user);
    $second = $order($user);

    $this->actingAs($user)->put(route('quotes.review.store', $first), ['rating' => 2]);
    $this->actingAs($user)->put(route('quotes.review.store', $second), ['rating' => 5]);

    expect(VendorReview::where('user_id', $user->id)->pluck('rating')->sort()->values()->all())->toBe([2, 5]);
});

test('an order of a registered vendor counts toward that vendor', function () use ($order) {
    $user = User::factory()->create();
    $quote = $order($user);

    $this->actingAs($user)->put(route('quotes.review.store', $quote), ['rating' => 4]);

    expect($quote->menus->sole()->reviews()->sole())->rating->toBe(4)->vendor_name->toBeNull();
});

test('a vendor typed by hand cannot be reviewed, even when a registered vendor has the same name', function () use ($order) {
    $user = User::factory()->create();
    RecommendedVendor::factory()->create(['name' => 'Bebek Purnama']);

    $this->actingAs($user)
        ->put(route('quotes.review.store', $order($user, 'Bebek Purnama', byHand: true)), ['rating' => 5])
        ->assertForbidden();

    expect(VendorReview::count())->toBe(0);
});

test('history marks which orders can be reviewed', function () use ($order) {
    $user = User::factory()->create();
    $order($user);
    $order($user, 'Bebek Purnama', byHand: true);

    $this->actingAs($user)
        ->get(route('history'))
        ->assertInertia(fn (Assert $page) => $page->where('events', fn ($events) => collect($events)
            ->flatMap(fn ($event) => $event['vendors'])
            ->mapWithKeys(fn ($vendor) => [$vendor['name'] => $vendor['can_review']])
            ->sortKeys()
            ->all() === ['Bebek Purnama' => false, 'Dapur Nusantara' => true]));
});

test('only the owner of a completed event can review its order', function () use ($order) {
    $user = User::factory()->create();

    $this->actingAs($user)->put(route('quotes.review.store', $order($user, status: EventStatus::Ongoing)), ['rating' => 4])->assertForbidden();
    $this->actingAs($user)->put(route('quotes.review.store', $order(User::factory()->create())), ['rating' => 4])->assertForbidden();
    $this->actingAs(User::factory()->admin()->create())->put(route('quotes.review.store', $order($user)), ['rating' => 4])->assertForbidden();

    expect(VendorReview::count())->toBe(0);
});

test('a quote that was not chosen cannot be reviewed', function () {
    $user = User::factory()->create();
    $event = Event::factory()->for($user)->create(['status' => EventStatus::Completed]);
    $quote = Quote::factory()->create(['vendor_need_id' => VendorNeed::factory()->create(['event_id' => $event->id])->id]);

    $this->actingAs($user)->put(route('quotes.review.store', $quote), ['rating' => 4])->assertForbidden();
});

test('the rating must be 1 to 5', function () use ($order) {
    $user = User::factory()->create();

    $this->actingAs($user)->put(route('quotes.review.store', $order($user)), ['rating' => 6])->assertSessionHasErrors('rating');
});

test('a user deletes their review of an order', function () use ($order) {
    $user = User::factory()->create();
    $quote = $order($user);
    $this->actingAs($user)->put(route('quotes.review.store', $quote), ['rating' => 4]);

    $this->actingAs(User::factory()->create())->delete(route('quotes.review.destroy', $quote));
    expect(VendorReview::count())->toBe(1);

    $this->actingAs($user)->delete(route('quotes.review.destroy', $quote));
    expect(VendorReview::count())->toBe(0);
});

test('history shows the user review of each order', function () use ($order) {
    $user = User::factory()->create();
    $quote = $order($user);
    $this->actingAs($user)->put(route('quotes.review.store', $quote), ['rating' => 4, 'comment' => 'Good']);

    $this->actingAs($user)
        ->get(route('history'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('history/index')
            ->where('events.0.vendors.0.quote_id', $quote->id)
            ->where('events.0.vendors.0.review', ['rating' => 4, 'comment' => 'Good']));
});

test('a review shows its author the event it was written for, but not other users', function () use ($order) {
    $user = User::factory()->create();
    $quote = $order($user);
    $quote->vendorNeed->event->update(['name' => 'Tech Fest']);
    $this->actingAs($user)->put(route('quotes.review.store', $quote), ['rating' => 4]);

    expect(VendorReview::sole()->quote->vendorNeed->event->name)->toBe('Tech Fest')
        ->and(VendorReview::summariesFor(['Dapur Nusantara'], $user)['dapur nusantara']['reviews'][0]['event'])->toBe('Tech Fest')
        ->and(VendorReview::summariesFor(['Dapur Nusantara'], User::factory()->create())['dapur nusantara']['reviews'][0]['event'])->toBeNull();
});
