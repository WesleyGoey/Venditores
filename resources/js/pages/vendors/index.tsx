import Heading from '@/components/heading';
import SortSelect from '@/components/sort-select';
import { RatingSummary } from '@/components/star-rating';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import VendorFormDialog from '@/components/vendor-form-dialog';
import VendorRejectDialog from '@/components/vendor-reject-dialog';
import VendorReviewsDialog from '@/components/vendor-reviews-dialog';
import AppLayout from '@/layouts/app-layout';
import { formatRupiah } from '@/lib/format';
import { matchesSearch } from '@/lib/search';
import { linkLabel } from '@/lib/social';
import { cn } from '@/lib/utils';
import { groupMenus } from '@/lib/vendor-groups';
import { sortVendors, vendorSortOptions, type VendorSort } from '@/lib/vendor-sort';
import { type RecommendedVendor, type SharedData, type VendorReview } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { ChevronRight, ExternalLink, Pencil, Search, Trash2 } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';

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

interface VendorCardProps {
    /** Unique on the page; ties the header to the panel it opens. */
    id: string;
    name: string;
    /** One line under the name, such as the categories or the sign-up date. */
    details: ReactNode;
    links?: ReactNode;
    /** Shown on the right of the header beside the chevron, such as the rating or the approve buttons. */
    aside?: ReactNode;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: ReactNode;
}

/**
 * A vendor as one expandable row, the same pattern as a need row on the landing sheet: the whole header
 * is the toggle, a blue chevron on the right turns down when open, and the menus unfold below it.
 */
function VendorCard({ id, name, details, links, aside, open, onOpenChange, children }: VendorCardProps) {
    const panelId = `vendor-menus-${id}`;

    return (
        <section className="sheet overflow-hidden rounded-2xl">
            <div className="relative flex items-start gap-4 px-5 py-4 transition-colors hover:bg-white/40 md:px-6 dark:hover:bg-white/5">
                <div className="min-w-0 flex-1 space-y-1.5">
                    <button
                        type="button"
                        onClick={() => onOpenChange(!open)}
                        aria-expanded={open}
                        aria-controls={panelId}
                        className="focus-visible:after:ring-ring block cursor-pointer text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset"
                    >
                        <span className="block text-lg leading-tight font-semibold">{name}</span>
                        <span className="text-muted-foreground mt-1 block text-xs">{details}</span>
                    </button>
                    {/* Above the toggle's hit area, so the links stay clickable. */}
                    {links && <div className="relative w-fit">{links}</div>}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                    {aside && <div className="relative flex items-center gap-2">{aside}</div>}
                    <ChevronRight
                        aria-hidden
                        className={cn(
                            'text-primary size-5 transition-transform duration-300 ease-out motion-reduce:transition-none',
                            open && 'rotate-90',
                        )}
                    />
                </div>
            </div>
            <div
                id={panelId}
                className={cn(
                    'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
                    open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
                )}
            >
                <div className="overflow-hidden" inert={!open}>
                    <div className="px-5 pb-5 md:px-6">{children}</div>
                </div>
            </div>
        </section>
    );
}

interface MenuListProps<T extends PendingMenu> {
    menus: T[];
    /** Extra lines under a menu: its links, its reviews, the admin's edit and delete. */
    footer?: (menu: T) => ReactNode;
    empty: string;
}

/** The menus of one vendor, inset as a well under its header: a ruled list with the price per unit set as a figure on the right. */
function MenuList<T extends PendingMenu>({ menus, footer, empty }: MenuListProps<T>) {
    return (
        <div className="rounded-2xl border border-white/70 bg-white/45 dark:border-white/10 dark:bg-white/5">
            {menus.length === 0 ? (
                <p className="text-muted-foreground px-4 py-4 text-sm">{empty}</p>
            ) : (
                <>
                    <div className="border-foreground/10 text-muted-foreground flex justify-between gap-4 border-b px-4 py-2 text-xs font-medium">
                        <span>Menu</span>
                        <span>Price per unit</span>
                    </div>
                    <ul className="divide-foreground/10 divide-y">
                        {menus.map((menu) => (
                            <li key={menu.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1.5 px-4 py-3.5">
                                <div className="min-w-0">
                                    <p className="leading-snug font-semibold">{menu.name}</p>
                                    <p className="text-muted-foreground text-xs">{menu.category}</p>
                                </div>
                                <p className="text-right leading-snug whitespace-nowrap tabular-nums">
                                    {menu.price_estimate === null ? (
                                        <span className="text-muted-foreground text-sm">No price</span>
                                    ) : (
                                        <>
                                            <span className="font-display font-semibold">
                                                {menu.unit ? '' : '~ '}
                                                {formatRupiah(menu.price_estimate)}
                                            </span>
                                            {menu.unit && <span className="text-muted-foreground text-xs"> / {menu.unit}</span>}
                                        </>
                                    )}
                                </p>
                                {menu.description && <p className="text-foreground/80 col-span-2 max-w-prose text-sm">{menu.description}</p>}
                                {footer && <div className="col-span-2">{footer(menu)}</div>}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
}

const menuCount = (count: number) => `${count} ${count === 1 ? 'menu' : 'menus'}`;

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
    const [openKeys, setOpenKeys] = useState<Set<string>>(new Set());
    // While searching, every matching vendor stays open so the matching menu is visible.
    const isOpen = (key: string) => query.trim() !== '' || openKeys.has(key);
    const toggle = (key: string, open: boolean) =>
        setOpenKeys((current) => {
            const keys = new Set(current);

            if (open) {
                keys.add(key);
            } else {
                keys.delete(key);
            }

            return keys;
        });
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
                    shownPending.length === 0 ? (
                        <p className="sheet text-muted-foreground rounded-2xl px-6 py-10 text-sm">
                            {(pendingVendors ?? []).length === 0
                                ? 'Nothing is waiting. When a vendor signs up, it appears here for you to approve or reject.'
                                : 'No waiting vendor matches this search.'}
                        </p>
                    ) : (
                        <div className="space-y-4">
                            {shownPending.map((vendor) => {
                                const key = `pending-${vendor.id}`;

                                return (
                                    <VendorCard
                                        key={key}
                                        id={key}
                                        name={vendor.name}
                                        details={`${vendor.email} · signed up ${vendor.registered_at} · ${menuCount(vendor.menus.length)}`}
                                        open={isOpen(key)}
                                        onOpenChange={(open) => toggle(key, open)}
                                        aside={
                                            <>
                                                <Button size="sm" onClick={() => approve(vendor)} aria-label={`Approve ${vendor.name}`}>
                                                    Approve vendor
                                                </Button>
                                                <VendorRejectDialog vendorId={vendor.id} vendorName={vendor.name} />
                                            </>
                                        }
                                    >
                                        <MenuList
                                            menus={vendor.menus}
                                            empty="No menus yet. You can wait until the vendor adds some."
                                            footer={(menu) => <Links contact={menu.contact} website={menu.website} />}
                                        />
                                    </VendorCard>
                                );
                            })}
                        </div>
                    )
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
                    <div className="space-y-4">
                        {shownVendors.map((vendor) => (
                            <VendorCard
                                key={vendor.key}
                                id={vendor.key}
                                name={vendor.name}
                                details={[
                                    isAdmin ? (vendor.menus[0].owner_email ?? 'Added by admin, no vendor account') : null,
                                    vendor.categories.join(', '),
                                    menuCount(vendor.menus.length),
                                    vendor.price_estimate !== null ? `from ${formatRupiah(vendor.price_estimate)}` : null,
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                links={<Links contact={vendor.contact} website={vendor.website} />}
                                aside={<RatingSummary rating={vendor.rating} count={vendor.reviews_count} />}
                                open={isOpen(vendor.key)}
                                onOpenChange={(open) => toggle(vendor.key, open)}
                            >
                                <MenuList
                                    menus={vendor.menus}
                                    empty="No menu fits this search or category."
                                    footer={(menu) => (
                                        <div className="-ml-2 flex min-w-0 items-center gap-1">
                                            <VendorReviewsDialog vendor={menu} />
                                            {isAdmin && (
                                                <div className="ml-auto flex shrink-0 items-center gap-1">
                                                    <VendorFormDialog
                                                        vendor={menu}
                                                        trigger={
                                                            <Button variant="ghost" size="icon" className="size-8" aria-label={`Edit ${menu.name}`}>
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
                                    )}
                                />
                            </VendorCard>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
