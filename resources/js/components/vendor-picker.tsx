import CategoryFilter, { ALL_CATEGORIES } from '@/components/category-filter';
import QuoteFormDialog from '@/components/quote-form-dialog';
import SegmentedControl from '@/components/segmented-control';
import SortSelect from '@/components/sort-select';
import { RatingSummary } from '@/components/star-rating';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ContactLinks } from '@/components/vendor-menu';
import VendorMenuDialog from '@/components/vendor-menu-dialog';
import { formatDate, formatRupiah } from '@/lib/format';
import { matchesSearch } from '@/lib/search';
import { groupMenus } from '@/lib/vendor-groups';
import { sortVendors, vendorSortOptions, type VendorSort } from '@/lib/vendor-sort';
import { type RecommendedVendor, type SharedData, type UsedVendor } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, ListChecks, Plus, Search, SearchX } from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';

interface VendorPickerProps {
    eventId: number;
    vendorNeedId: number;
    needCategory: string;
    /** Listed categories that go with the need's category (same category excluded). */
    relatedCategories: string[];
    recommended: RecommendedVendor[];
    used: UsedVendor[];
}

type Tab = 'verified' | 'history';

/** Two scopes: the need's own and related categories, or every other category, which can be narrowed to one. */
type Scope = 'same' | 'other';

/** Vendors per page. */
const PAGE_SIZE = 5;

type UsedSort = 'recent' | 'name_asc' | 'name_desc' | 'price_asc' | 'price_desc';

const usedSortOptions: { value: UsedSort; label: string }[] = [
    { value: 'recent', label: 'Most recent' },
    { value: 'name_asc', label: 'Name: A to Z' },
    { value: 'name_desc', label: 'Name: Z to A' },
    { value: 'price_asc', label: 'Price: low to high' },
    { value: 'price_desc', label: 'Price: high to low' },
];

function sortUsed(items: UsedVendor[], sort: UsedSort): UsedVendor[] {
    const compare: Record<UsedSort, (a: UsedVendor, b: UsedVendor) => number> = {
        recent: (a, b) => b.event_date.localeCompare(a.event_date),
        name_asc: (a, b) => a.name.localeCompare(b.name),
        name_desc: (a, b) => b.name.localeCompare(a.name),
        price_asc: (a, b) => a.price - b.price,
        price_desc: (a, b) => b.price - a.price,
    };

    return [...items].sort(compare[sort]);
}

/** The server decides whether a category is the need's own or one that goes with it, Indonesian names included. */
const isSame = (item: { matches_need?: boolean }): boolean => item.matches_need === true;

const menuCount = (count: number) => `${count} ${count === 1 ? 'menu' : 'menus'}`;

interface VendorRowProps {
    index: number;
    name: string;
    rating: ReactNode;
    /** Who and what: the categories and menu count, or the account behind a vendor used before. */
    meta: string;
    detail?: string | null;
    links: ReactNode;
    priceLabel: string;
    price: number | null;
    action: ReactNode;
}

/** One vendor as a ruled row, the same reading order as the Vendors page: who, what, how to reach them, then the price and the one action. */
function VendorRow({ index, name, rating, meta, detail, links, priceLabel, price, action }: VendorRowProps) {
    return (
        <li
            className="row-in grid gap-x-6 gap-y-3 px-5 py-4 transition-colors duration-200 hover:bg-white/40 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center dark:hover:bg-white/5"
            style={{ '--i': index } as CSSProperties}
        >
            <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <p className="text-lg leading-snug font-semibold">{name}</p>
                    {rating}
                </div>
                <p className="text-muted-foreground text-sm">{meta}</p>
                {detail && <p className="text-foreground/80 line-clamp-2 max-w-prose text-sm">{detail}</p>}
                {links}
            </div>
            <div className="flex items-center justify-between gap-5 sm:justify-end">
                <div className="sm:text-right">
                    <p className="text-muted-foreground text-xs font-medium">{priceLabel}</p>
                    <p className="font-display text-lg font-semibold whitespace-nowrap tabular-nums">
                        {price !== null ? formatRupiah(price) : 'No price yet'}
                    </p>
                </div>
                {action}
            </div>
        </li>
    );
}

/**
 * Pick a vendor the admin verified, or one you used before, and add it as a quote.
 * Same category lists the vendors that offer this need, with all their menus. Other lists what vendors offer outside it:
 * a caterer that also rents a hall shows there with only the hall, so one vendor can appear under both.
 */
export default function VendorPicker({ eventId, vendorNeedId, needCategory, relatedCategories, recommended, used }: VendorPickerProps) {
    const { vendorCategories } = usePage<SharedData>().props;
    const [tab, setTab] = useState<Tab>('verified');
    const [scope, setScope] = useState<Scope>('same');
    const [otherCategory, setOtherCategory] = useState(ALL_CATEGORIES);
    const [page, setPage] = useState(1);
    const [query, setQuery] = useState('');
    const [verifiedSort, setVerifiedSort] = useState<VendorSort>('rating_desc');
    const [usedOrder, setUsedOrder] = useState<UsedSort>('recent');

    const allVendors = groupMenus(recommended);
    const sameVendors = allVendors.filter(isSame);
    const otherVendors = groupMenus(recommended.filter((menu) => !isSame(menu)));
    const sameUsed = used.filter(isSame);
    const otherUsed = used.filter((vendor) => !isSame(vendor));

    const inCategory = (categories: string[]) => scope === 'same' || otherCategory === ALL_CATEGORIES || categories.includes(otherCategory);

    const shownVerified = sortVendors(
        (scope === 'same' ? sameVendors : otherVendors).filter(
            (vendor) =>
                inCategory(vendor.categories) &&
                (matchesSearch(query, vendor.name) || vendor.menus.some((menu) => matchesSearch(query, menu.name, menu.description, menu.category))),
        ),
        verifiedSort,
    );
    const shownUsed = sortUsed(
        (scope === 'same' ? sameUsed : otherUsed).filter(
            (vendor) => inCategory([vendor.category]) && matchesSearch(query, vendor.name, vendor.owner, vendor.category, vendor.event),
        ),
        usedOrder,
    );
    const total = tab === 'verified' ? shownVerified.length : shownUsed.length;
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const current = Math.min(page, pages);
    const slice = <T,>(items: T[]) => items.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

    // The other categories on this tab, in the app's category order, with how many vendors offer each.
    const otherPool = tab === 'verified' ? otherVendors.map((vendor) => vendor.categories) : otherUsed.map((vendor) => [vendor.category]);
    const otherCounts: Record<string, number> = { [ALL_CATEGORIES]: otherPool.length };

    for (const categories of otherPool) {
        for (const name of new Set(categories)) {
            otherCounts[name] = (otherCounts[name] ?? 0) + 1;
        }
    }

    const otherCategories = [
        ...vendorCategories.filter((name) => name in otherCounts),
        ...Object.keys(otherCounts).filter((name) => name !== ALL_CATEGORIES && !vendorCategories.includes(name)),
    ];

    const change = (next: () => void) => {
        next();
        setPage(1);
    };

    const sameLabel = [needCategory, ...relatedCategories].join(', ');
    // A new list (tab, scope, category, page or order) rises in; typing in the search does not replay it.
    const listKey = [tab, scope, otherCategory, current, verifiedSort, usedOrder].join('-');

    return (
        <Card>
            <CardHeader className="flex flex-col gap-4 space-y-0 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                    <CardTitle className="text-xl">Pick a vendor</CardTitle>
                    <CardDescription className="text-sm">Choose one and add it straight to your quotes.</CardDescription>
                </div>
                <SegmentedControl
                    label="Where vendors come from"
                    value={tab}
                    onChange={(value) =>
                        change(() => {
                            setTab(value);
                            setOtherCategory(ALL_CATEGORIES);
                        })
                    }
                    segments={[
                        { value: 'verified', label: 'Verified', count: allVendors.length },
                        { value: 'history', label: 'History', count: used.length },
                    ]}
                />
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <SegmentedControl
                        label="Category"
                        value={scope}
                        onChange={(value) =>
                            change(() => {
                                setScope(value);
                                setOtherCategory(ALL_CATEGORIES);
                            })
                        }
                        segments={[
                            { value: 'same', label: 'Same category', count: tab === 'verified' ? sameVendors.length : sameUsed.length },
                            { value: 'other', label: 'Other categories', count: tab === 'verified' ? otherVendors.length : otherUsed.length },
                        ]}
                    />
                    <span className="text-muted-foreground text-sm">
                        {scope === 'same' ? sameLabel : `Menus outside ${needCategory}, from every vendor that offers them.`}
                    </span>
                </div>

                {scope === 'other' && otherCategories.length > 0 && (
                    <CategoryFilter
                        categories={otherCategories}
                        value={otherCategory}
                        onChange={(value) => change(() => setOtherCategory(value))}
                        counts={otherCounts}
                        label="Narrow other vendors to one category"
                    />
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                        <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                        <Input
                            value={query}
                            onChange={(e) => change(() => setQuery(e.target.value))}
                            placeholder="Search name, vendor or description"
                            className="pl-9"
                            aria-label="Search vendors"
                        />
                    </div>
                    {tab === 'verified' ? (
                        <SortSelect value={verifiedSort} onChange={(value) => change(() => setVerifiedSort(value))} options={vendorSortOptions} />
                    ) : (
                        <SortSelect value={usedOrder} onChange={(value) => change(() => setUsedOrder(value))} options={usedSortOptions} />
                    )}
                </div>

                {total === 0 ? (
                    <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-2xl border border-dashed border-black/10 px-4 py-10 text-center text-sm dark:border-white/15">
                        <SearchX className="size-6 opacity-60" />
                        <p className="max-w-sm">
                            {query
                                ? 'Nothing matches your search.'
                                : tab === 'verified'
                                  ? scope === 'same'
                                      ? 'No verified vendor offers this category yet. Try Other categories.'
                                      : 'No verified vendor offers other categories yet.'
                                  : 'No vendors used before. Vendors you choose in an event show up here.'}
                        </p>
                    </div>
                ) : (
                    <ul
                        key={listKey}
                        className="divide-foreground/10 divide-y overflow-hidden rounded-2xl border border-white/70 bg-white/45 dark:border-white/10 dark:bg-white/5"
                    >
                        {tab === 'verified'
                            ? slice(shownVerified).map((vendor, index) => (
                                  <VendorRow
                                      key={vendor.key}
                                      index={index}
                                      name={vendor.name}
                                      rating={<RatingSummary rating={vendor.rating} count={vendor.reviews_count} />}
                                      meta={`${vendor.categories.join(', ')} · ${menuCount(vendor.menus.length)}`}
                                      detail={vendor.menus.map((menu) => menu.name).join(', ')}
                                      links={<ContactLinks contact={vendor.contact} website={vendor.website} />}
                                      priceLabel="From"
                                      price={vendor.price_estimate}
                                      action={
                                          <VendorMenuDialog
                                              eventId={eventId}
                                              vendorNeedId={vendorNeedId}
                                              vendor={vendor}
                                              initialCategory={scope === 'other' ? otherCategory : ALL_CATEGORIES}
                                              alwaysShowCategories={scope === 'other'}
                                              trigger={
                                                  <Button className="shrink-0">
                                                      <ListChecks className="size-4" />
                                                      Check menus
                                                  </Button>
                                              }
                                          />
                                      }
                                  />
                              ))
                            : slice(shownUsed).map((vendor, index) => (
                                  <VendorRow
                                      key={`${vendor.name}-${vendor.category}`}
                                      index={index}
                                      name={vendor.name}
                                      rating={<RatingSummary rating={vendor.rating} count={vendor.reviews_count} />}
                                      meta={[vendor.owner ? `by ${vendor.owner}` : null, vendor.category].filter(Boolean).join(' · ')}
                                      detail={`Used for ${vendor.event} (${formatDate(vendor.event_date)})`}
                                      links={<ContactLinks contact={vendor.contact} website={null} />}
                                      priceLabel="Previous price"
                                      price={vendor.price}
                                      action={
                                          <QuoteFormDialog
                                              eventId={eventId}
                                              vendorNeedId={vendorNeedId}
                                              defaults={{
                                                  menu_ids: vendor.menu_ids,
                                                  vendor_name: vendor.name,
                                                  vendor_contact: vendor.contact ?? '',
                                                  price: String(vendor.price),
                                                  notes: vendor.notes ?? '',
                                              }}
                                              trigger={
                                                  <Button className="shrink-0">
                                                      <Plus className="size-4" />
                                                      Add as quote
                                                  </Button>
                                              }
                                          />
                                      }
                                  />
                              ))}
                    </ul>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link href={route('vendors.index')} className="text-muted-foreground hover:text-foreground text-sm hover:underline">
                        See all vendors and reviews
                    </Link>
                    {pages > 1 && (
                        <div className="flex items-center gap-2 text-sm">
                            <span className="text-muted-foreground tabular-nums">
                                {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, total)} of {total}
                            </span>
                            <Button
                                variant="outline"
                                size="icon"
                                className="size-9"
                                aria-label="Previous page"
                                disabled={current === 1}
                                onClick={() => setPage(current - 1)}
                            >
                                <ChevronLeft className="size-4" />
                            </Button>
                            <Button
                                variant="outline"
                                size="icon"
                                className="size-9"
                                aria-label="Next page"
                                disabled={current === pages}
                                onClick={() => setPage(current + 1)}
                            >
                                <ChevronRight className="size-4" />
                            </Button>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
