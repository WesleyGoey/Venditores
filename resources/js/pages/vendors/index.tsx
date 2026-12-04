import Heading from '@/components/heading';
import SortSelect from '@/components/sort-select';
import { RatingSummary } from '@/components/star-rating';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import VendorFormDialog from '@/components/vendor-form-dialog';
import VendorRejectDialog from '@/components/vendor-reject-dialog';
import VendorReviewsDialog from '@/components/vendor-reviews-dialog';
import AppLayout from '@/layouts/app-layout';
import { formatUnitPrice } from '@/lib/format';
import { matchesSearch } from '@/lib/search';
import { linkLabel } from '@/lib/social';
import { cn } from '@/lib/utils';
import { groupMenus } from '@/lib/vendor-groups';
import { sortVendors, vendorSortOptions, type VendorSort } from '@/lib/vendor-sort';
import { type RecommendedVendor, type SharedData, type VendorReview } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { ExternalLink, Pencil, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

type DirectoryMenu = RecommendedVendor & {
    /** Only sent to the admin. */
    owner_email: string | null;
    reviews: VendorReview[];
    my_review: { rating: number; comment: string | null } | null;
};

type PendingMenu = Pick<RecommendedVendor, 'id' | 'name' | 'category' | 'description' | 'contact' | 'website' | 'price_estimate' | 'unit'>;

/** A vendor account waiting for the admin, with the menus it listed so far. */
interface PendingVendor {
    id: number;
    name: string;
    email: string;
    registered_at: string;
    menus: PendingMenu[];
}

interface VendorsIndexProps {
    vendors: DirectoryMenu[];
    /** Only sent to the admin. */
    pendingVendors: PendingVendor[] | null;
}

function Links({ contact, website }: { contact: string | null; website: string | null }) {
    if (!contact && !website) {
        return null;
    }

    return (
        <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {contact && <span>{contact}</span>}
            {website && (
                <a href={website} target="_blank" rel="noreferrer noopener" className="text-primary inline-flex items-center gap-1 hover:underline">
                    <ExternalLink className="size-3" />
                    {linkLabel(website)}
                </a>
            )}
        </div>
    );
}

export default function VendorsIndex({ vendors, pendingVendors }: VendorsIndexProps) {
    const { auth, vendorCategories } = usePage<SharedData>().props;
    const isAdmin = auth.user.is_admin;
    // Something waiting for the admin is the first thing to see.
    const [tab, setTab] = useState<'recommended' | 'pending'>(pendingVendors && pendingVendors.length > 0 ? 'pending' : 'recommended');
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('All');
    const [sort, setSort] = useState<VendorSort>('name_asc');
    const groups = useMemo(() => groupMenus(vendors), [vendors]);
    const categories = useMemo(() => {
        const used = new Set(vendors.map((menu) => menu.category));

        return ['All', ...vendorCategories.filter((name) => used.has(name))];
    }, [vendors, vendorCategories]);

    // A vendor shows when one of its menus fits the category and the search; only those menus are listed.
    const shownVendors = useMemo(
        () =>
            sortVendors(
                groups
                    .map((group) => ({
                        ...group,
                        menus: group.menus.filter(
                            (menu) =>
                                (category === 'All' || menu.category === category) &&
                                (matchesSearch(query, group.name) || matchesSearch(query, menu.name, menu.category, menu.description)),
                        ),
                    }))
                    .filter((group) => group.menus.length > 0),
                sort,
            ),
        [groups, query, category, sort],
    );
    const shownPending = useMemo(
        () =>
            (pendingVendors ?? []).filter(
                (vendor) =>
                    matchesSearch(query, vendor.name, vendor.email) || vendor.menus.some((menu) => matchesSearch(query, menu.name, menu.category)),
            ),
        [pendingVendors, query],
    );

    const approve = (vendor: PendingVendor) => {
        router.patch(route('vendor-accounts.status.update', vendor.id), { status: 'approved' }, { preserveScroll: true });
    };

    const deleteMenu = (menu: RecommendedVendor) => {
        if (confirm(`Delete the menu "${menu.name}" and its reviews?`)) {
            router.delete(route('vendors.destroy', menu.id), { preserveScroll: true });
        }
    };

    return (
        <AppLayout>
            <Head title="Vendors" />
            <Heading
                title={isAdmin ? 'Recommended vendors' : 'Vendors'}
                description={
                    isAdmin
                        ? 'Every new vendor account waits here. Check its menus, then approve the vendor. Users see the menus of approved vendors on every vendor need.'
                        : 'Recommended by the admin, with ratings from other committees for each menu. To rate a vendor you chose, open History.'
                }
            />
            <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-3">
                    {pendingVendors !== null && (
                        <div
                            className="inline-flex rounded-xl border border-white/70 bg-white/40 p-1 text-sm dark:border-white/10 dark:bg-white/5"
                            role="tablist"
                        >
                            {(
                                [
                                    ['pending', `Waiting for approval (${pendingVendors.length})`],
                                    ['recommended', `Recommended (${groups.length})`],
                                ] as const
                            ).map(([value, label]) => (
                                <button
                                    key={value}
                                    type="button"
                                    role="tab"
                                    aria-selected={tab === value}
                                    onClick={() => setTab(value)}
                                    className={cn(
                                        'rounded-md px-3 py-1.5 font-medium',
                                        tab === value ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    )}
                    <div className="relative w-full max-w-xs">
                        <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                        <Input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search vendor, menu or category"
                            className="pl-8"
                        />
                    </div>
                    {tab === 'recommended' && <SortSelect value={sort} onChange={setSort} options={vendorSortOptions} />}
                </div>

                {tab === 'recommended' && categories.length > 2 && (
                    <div className="flex flex-wrap gap-1.5" aria-label="Filter by category">
                        {categories.map((name) => (
                            <button
                                key={name}
                                type="button"
                                onClick={() => setCategory(name)}
                                aria-pressed={category === name}
                                className={cn(
                                    'min-h-9 cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium',
                                    category === name
                                        ? 'border-foreground bg-foreground text-background'
                                        : 'border-foreground/15 bg-white/40 hover:bg-white/80 dark:border-white/10 dark:bg-white/5',
                                )}
                            >
                                {name}
                            </button>
                        ))}
                    </div>
                )}

                {tab === 'pending' ? (
                    <div className="sheet overflow-hidden rounded-2xl">
                        {shownPending.length === 0 ? (
                            <p className="text-muted-foreground px-6 py-10 text-sm">
                                {(pendingVendors ?? []).length === 0
                                    ? 'Nothing is waiting. When a vendor signs up, it appears here for you to approve or reject.'
                                    : 'No waiting vendor matches this search.'}
                            </p>
                        ) : (
                            <ul className="divide-foreground/10 divide-y">
                                {shownPending.map((vendor) => (
                                    <li key={vendor.id} className="grid gap-4 px-5 py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
                                        <div className="min-w-0 space-y-3">
                                            <div className="space-y-0.5">
                                                <p className="text-lg font-semibold">{vendor.name}</p>
                                                <p className="text-muted-foreground text-xs">
                                                    {vendor.email} · signed up {vendor.registered_at}
                                                </p>
                                            </div>
                                            {vendor.menus.length === 0 ? (
                                                <p className="text-muted-foreground text-sm">
                                                    No menus yet. You can wait until the vendor adds some.
                                                </p>
                                            ) : (
                                                <ul className="divide-foreground/10 border-foreground/10 divide-y rounded-xl border bg-white/40 dark:bg-white/5">
                                                    {vendor.menus.map((menu) => (
                                                        <li key={menu.id} className="space-y-1 px-4 py-3">
                                                            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                                                                <p className="font-medium">{menu.name}</p>
                                                                <p className="text-sm tabular-nums">
                                                                    {menu.price_estimate !== null
                                                                        ? formatUnitPrice(menu.price_estimate, menu.unit)
                                                                        : 'No price'}
                                                                </p>
                                                            </div>
                                                            <p className="text-muted-foreground text-xs">{menu.category}</p>
                                                            {menu.description && <p className="text-sm">{menu.description}</p>}
                                                            <Links contact={menu.contact} website={menu.website} />
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                        <div className="flex gap-2">
                                            <Button size="sm" onClick={() => approve(vendor)} aria-label={`Approve ${vendor.name}`}>
                                                Approve vendor
                                            </Button>
                                            <VendorRejectDialog vendorId={vendor.id} vendorName={vendor.name} />
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                ) : shownVendors.length === 0 ? (
                    groups.length === 0 ? (
                        <div className="sheet rounded-2xl px-6 py-10">
                            <p className="font-display text-xl font-semibold">No recommended vendors yet</p>
                            {isAdmin ? (
                                <p className="text-muted-foreground mt-1 max-w-md text-sm">
                                    When a vendor signs up, it waits under Waiting for approval. Each vendor you approve shows up here with its menus.
                                </p>
                            ) : (
                                <p className="text-muted-foreground mt-1 max-w-md text-sm">
                                    The admin has not recommended any vendor yet. To find vendors now, open a vendor need in{' '}
                                    <Link href={route('events.index')} className="text-foreground font-medium underline underline-offset-4">
                                        your events
                                    </Link>{' '}
                                    and use Find vendors online.
                                </p>
                            )}
                        </div>
                    ) : (
                        <p className="sheet text-muted-foreground rounded-2xl px-6 py-10 text-sm">No vendor matches this search or category.</p>
                    )
                ) : (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {shownVendors.map((vendor) => (
                            <div key={vendor.key} className="sheet flex flex-col gap-3 rounded-2xl p-5">
                                <div className="space-y-1">
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="text-lg leading-tight font-semibold">{vendor.name}</p>
                                        <RatingSummary rating={vendor.rating} count={vendor.reviews_count} />
                                    </div>
                                    {isAdmin && (
                                        <p className="text-muted-foreground text-xs">
                                            {vendor.menus[0].owner_email ?? 'Added by admin, no vendor account'}
                                        </p>
                                    )}
                                    <Links contact={vendor.contact} website={vendor.website} />
                                </div>
                                <ul className="divide-foreground/10 border-foreground/10 divide-y border-t">
                                    {vendor.menus.map((menu) => (
                                        <li key={menu.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-3">
                                            <div className="min-w-0">
                                                <p className="font-medium">{menu.name}</p>
                                                <p className="text-muted-foreground text-xs">{menu.category}</p>
                                            </div>
                                            <p className="text-right text-sm tabular-nums">
                                                {menu.price_estimate !== null ? formatUnitPrice(menu.price_estimate, menu.unit) : 'No price'}
                                            </p>
                                            {menu.description && <p className="col-span-2 text-sm">{menu.description}</p>}
                                            <div className="col-span-2 flex min-w-0 items-center gap-1">
                                                <VendorReviewsDialog vendor={menu} />
                                                {isAdmin && (
                                                    <div className="ml-auto flex shrink-0 items-center gap-1">
                                                        <VendorFormDialog
                                                            vendor={menu}
                                                            trigger={
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="size-8"
                                                                    aria-label={`Edit ${menu.name}`}
                                                                >
                                                                    <Pencil className="size-4" />
                                                                </Button>
                                                            }
                                                        />
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="size-8"
                                                            aria-label={`Delete ${menu.name}`}
                                                            onClick={() => deleteMenu(menu)}
                                                        >
                                                            <Trash2 className="size-4" />
                                                        </Button>
                                                    </div>
                                                )}
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
