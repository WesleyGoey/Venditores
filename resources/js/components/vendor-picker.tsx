import CategoryFilter, { ALL_CATEGORIES } from '@/components/category-filter';
import QuoteFormDialog from '@/components/quote-form-dialog';
import SortSelect from '@/components/sort-select';
import { RatingSummary } from '@/components/star-rating';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ContactLinks } from '@/components/vendor-menu';
import VendorMenuDialog from '@/components/vendor-menu-dialog';
import { formatDate, formatRupiah } from '@/lib/format';
import { matchesSearch } from '@/lib/search';
import { cn } from '@/lib/utils';
import { groupMenus } from '@/lib/vendor-groups';
import { sortVendors, vendorSortOptions, type VendorSort } from '@/lib/vendor-sort';
import { type RecommendedVendor, type SharedData, type UsedVendor } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, ListChecks, Plus, Search, SearchX } from 'lucide-react';
import { useState, type ReactNode } from 'react';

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

/** Two filters: the need's own and related categories, or every other category, which can be narrowed to one. */
type Filter = 'same' | 'other';

/** Vendors per page, two rows of the two-column grid. */
const PAGE_SIZE = 4;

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

/** The server decides whether a vendor's category is the need's own or one that goes with it, Indonesian names included. */
const isSame = (vendor: { matches_need?: boolean }): boolean => vendor.matches_need === true;

interface VendorCardProps {
    name: string;
    owner?: string | null;
    category: string;
    rating?: ReactNode;
    text?: string | null;
    priceLabel: string;
    price: number | null;
    links: ReactNode;
    action: ReactNode;
}

/** One vendor as a card: who, what they offer, price, and one clear action. */
function VendorCard({ name, owner, category, rating, text, priceLabel, price, links, action }: VendorCardProps) {
    return (
        <li className="flex flex-col gap-3 rounded-xl border border-black/10 bg-white/60 p-4 shadow-sm transition-shadow hover:shadow-md dark:border-white/15 dark:bg-white/5">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="truncate font-semibold">{name}</p>
                    {owner && <p className="text-muted-foreground truncate text-xs">by {owner}</p>}
                    <span className="text-muted-foreground mt-0.5 block text-xs">{category}</span>
                </div>
                {rating}
            </div>

            {text && <p className="text-muted-foreground line-clamp-3 text-sm leading-relaxed">{text}</p>}

            <div className="mt-auto flex items-end justify-between gap-3 border-t border-black/5 pt-3 dark:border-white/10">
                <div>
                    <p className="text-muted-foreground text-xs">{priceLabel}</p>
                    <p className="font-semibold tabular-nums">{price !== null ? formatRupiah(price) : 'No price yet'}</p>
                </div>
                {action}
            </div>

            {links}
        </li>
    );
}

/** Pick a vendor the admin verified, or one you used before, and add it as a quote. */
export default function VendorPicker({ eventId, vendorNeedId, needCategory, relatedCategories, recommended, used }: VendorPickerProps) {
    const { vendorCategories } = usePage<SharedData>().props;
    const [tab, setTab] = useState<Tab>('verified');
    const [filter, setFilter] = useState<Filter>('same');
    const [otherCategory, setOtherCategory] = useState(ALL_CATEGORIES);
    const [page, setPage] = useState(1);
    const [query, setQuery] = useState('');
    const [recommendedSort, setRecommendedSort] = useState<VendorSort>('rating_desc');
    const [usedOrder, setUsedOrder] = useState<UsedSort>('recent');

    const vendors = groupMenus(recommended);
    const otherVendors = vendors.filter((vendor) => !isSame(vendor));
    const otherUsed = used.filter((vendor) => !isSame(vendor));
    // On Other, a vendor can be narrowed to one of the categories it offers.
    const inOtherCategory = (categories: string[]) => filter === 'same' || otherCategory === ALL_CATEGORIES || categories.includes(otherCategory);
    const keep = (vendor: { matches_need?: boolean }, categories: string[]) => isSame(vendor) === (filter === 'same') && inOtherCategory(categories);

    const shownRecommended = sortVendors(
        vendors.filter(
            (vendor) =>
                keep(vendor, vendor.categories) &&
                (matchesSearch(query, vendor.name) || vendor.menus.some((menu) => matchesSearch(query, menu.name, menu.description, menu.category))),
        ),
        recommendedSort,
    );
    const shownUsed = sortUsed(
        used.filter((vendor) => keep(vendor, [vendor.category]) && matchesSearch(query, vendor.name, vendor.owner, vendor.category, vendor.event)),
        usedOrder,
    );
    const total = tab === 'verified' ? shownRecommended.length : shownUsed.length;
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const current = Math.min(page, pages);
    const slice = <T,>(items: T[]) => items.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

    const count = (items: { matches_need?: boolean }[], want: Filter) => items.filter((item) => isSame(item) === (want === 'same')).length;
    const tabItems = tab === 'verified' ? vendors : used;

    // The other categories on this tab, in the app's category order, with how many vendors offer each.
    const otherCounts: Record<string, number> = { [ALL_CATEGORIES]: tab === 'verified' ? otherVendors.length : otherUsed.length };
    for (const categories of tab === 'verified' ? otherVendors.map((vendor) => vendor.categories) : otherUsed.map((vendor) => [vendor.category])) {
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

    return (
        <Card>
            <CardHeader className="flex flex-col gap-4 space-y-0 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                    <CardTitle className="text-lg">Pick a vendor</CardTitle>
                    <CardDescription>Choose one and add it straight to your quotes.</CardDescription>
                </div>
                <div
                    className="inline-flex self-start rounded-xl border border-white/70 bg-white/40 p-1 text-sm dark:border-white/10 dark:bg-white/5"
                    role="tablist"
                >
                    {(
                        [
                            ['verified', 'Verified', vendors.length],
                            ['history', 'History', used.length],
                        ] as const
                    ).map(([value, label, n]) => (
                        <button
                            key={value}
                            type="button"
                            role="tab"
                            aria-selected={tab === value}
                            onClick={() =>
                                change(() => {
                                    setTab(value);
                                    setOtherCategory(ALL_CATEGORIES);
                                })
                            }
                            className={cn(
                                'rounded-lg px-3 py-1.5 font-medium transition-colors',
                                tab === value ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {label} <span className="opacity-70">{n}</span>
                        </button>
                    ))}
                </div>
            </CardHeader>
            <CardContent className="space-y-5">
                <div className="flex flex-wrap items-center gap-2" aria-label="Filter by category">
                    {(
                        [
                            ['same', 'Same category'],
                            ['other', 'Other'],
                        ] as const
                    ).map(([value, label]) => (
                        <button
                            key={value}
                            type="button"
                            onClick={() =>
                                change(() => {
                                    setFilter(value);
                                    setOtherCategory(ALL_CATEGORIES);
                                })
                            }
                            aria-pressed={filter === value}
                            className={cn(
                                'min-h-9 cursor-pointer rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
                                filter === value
                                    ? 'border-foreground bg-foreground text-background'
                                    : 'border-foreground/15 bg-white/40 hover:bg-white/80 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10',
                            )}
                        >
                            {label} <span className="opacity-70">{count(tabItems, value)}</span>
                        </button>
                    ))}
                    {filter === 'same' && <span className="text-muted-foreground text-xs">{sameLabel}</span>}
                </div>

                {filter === 'other' && otherCategories.length > 0 && (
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
                        <SortSelect
                            value={recommendedSort}
                            onChange={(value) => change(() => setRecommendedSort(value))}
                            options={vendorSortOptions}
                        />
                    ) : (
                        <SortSelect value={usedOrder} onChange={(value) => change(() => setUsedOrder(value))} options={usedSortOptions} />
                    )}
                </div>

                {total === 0 ? (
                    <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed border-black/10 px-4 py-10 text-center text-sm dark:border-white/15">
                        <SearchX className="size-6 opacity-60" />
                        <p className="max-w-sm">
                            {tab === 'verified'
                                ? query
                                    ? 'Nothing matches your search.'
                                    : filter === 'same'
                                      ? 'No verified vendors in this category yet. Try the Other filter.'
                                      : 'No verified vendors in other categories yet.'
                                : query
                                  ? 'Nothing matches your search.'
                                  : 'No vendors used before. Vendors you choose in an event show up here.'}
                        </p>
                    </div>
                ) : (
                    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {tab === 'verified'
                            ? slice(shownRecommended).map((vendor) => (
                                  <VendorCard
                                      key={vendor.key}
                                      name={vendor.name}
                                      category={vendor.categories.join(', ')}
                                      rating={<RatingSummary rating={vendor.rating} count={vendor.reviews_count} />}
                                      text={`${vendor.menus.length} ${vendor.menus.length === 1 ? 'menu' : 'menus'}: ${vendor.menus.map((menu) => menu.name).join(', ')}`}
                                      priceLabel="From"
                                      price={vendor.price_estimate}
                                      links={<ContactLinks contact={vendor.contact} website={vendor.website} />}
                                      action={
                                          <VendorMenuDialog
                                              eventId={eventId}
                                              vendorNeedId={vendorNeedId}
                                              vendor={vendor}
                                              initialCategory={filter === 'other' ? otherCategory : ALL_CATEGORIES}
                                              trigger={
                                                  <Button size="sm" className="shrink-0">
                                                      <ListChecks className="size-4" />
                                                      Check menus
                                                  </Button>
                                              }
                                          />
                                      }
                                  />
                              ))
                            : slice(shownUsed).map((vendor) => (
                                  <VendorCard
                                      key={`${vendor.name}-${vendor.category}`}
                                      name={vendor.name}
                                      owner={vendor.owner}
                                      category={vendor.category}
                                      rating={<RatingSummary rating={vendor.rating} count={vendor.reviews_count} />}
                                      text={`Used for ${vendor.event} (${formatDate(vendor.event_date)})`}
                                      priceLabel="Previous price"
                                      price={vendor.price}
                                      links={vendor.contact && <p className="text-muted-foreground text-xs">{vendor.contact}</p>}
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
                                                  <Button size="sm" className="shrink-0">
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
                    <Link href={route('vendors.index')} className="text-muted-foreground hover:text-foreground text-xs hover:underline">
                        See all vendors and reviews
                    </Link>
                    {pages > 1 && (
                        <div className="flex items-center gap-2 text-sm">
                            <span className="text-muted-foreground text-xs tabular-nums">
                                {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, total)} of {total}
                            </span>
                            <Button
                                variant="outline"
                                size="icon"
                                className="size-8"
                                aria-label="Previous page"
                                disabled={current === 1}
                                onClick={() => setPage(current - 1)}
                            >
                                <ChevronLeft className="size-4" />
                            </Button>
                            <Button
                                variant="outline"
                                size="icon"
                                className="size-8"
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
