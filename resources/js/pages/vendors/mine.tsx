import CategoryFilter, { ALL_CATEGORIES } from '@/components/category-filter';
import Heading from '@/components/heading';
import MenuUploadDialog from '@/components/menu-upload-dialog';
import { RatingSummary } from '@/components/star-rating';
import { VendorStatusBadge } from '@/components/status-badges';
import { Button } from '@/components/ui/button';
import VendorFormDialog from '@/components/vendor-form-dialog';
import { ContactLinks, MenuPrice } from '@/components/vendor-menu';
import VendorReviewsDialog from '@/components/vendor-reviews-dialog';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import { type RecommendedVendor, type SharedData, type VendorReview, type VendorStatus } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { GripVertical, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';

type MyMenu = RecommendedVendor & {
    /** A menu is only rejected on its own when the admin did so before accounts were verified as a whole. */
    status: VendorStatus;
    admin_note: string | null;
    reviews: VendorReview[];
    my_review: null;
};

interface MyVendorsProps {
    /** Whether the admin verified this vendor account, the reason when it did not, and how committees reach it. */
    account: { status: VendorStatus | null; note: string | null; contact: string | null; website: string | null };
    /** In the order committees see them. */
    vendors: MyMenu[];
}

const accountText: Record<VendorStatus, string> = {
    pending: 'The admin is checking your account. Add your menus now: committees see them as soon as you are verified.',
    approved: 'Your account is verified. Committees see every menu you save right away.',
    rejected: 'Your account was not verified. Fix your menus as the note says; saving a menu sends your account to the admin again.',
};

type SaveState = 'idle' | 'saving' | 'saved' | 'failed';

const sameOrder = (a: number[], b: number[]) => a.length === b.length && a.every((id, index) => id === b[index]);

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A drag in progress, kept outside React so following the pointer never waits for a render. */
interface DragState {
    id: number;
    /** Where the pointer and the row's top (in list coordinates) were when the drag started. */
    startY: number;
    startTop: number;
    /** How far the pointer has moved since, kept inside the list. */
    dy: number;
}

/**
 * What a vendor account sees: whether the admin verified it, its contact, and its offerings with what committees wrote
 * about each one. The vendor drags a menu by its handle (or moves it with the arrow keys) to set the order committees see.
 */
export default function MyVendors({ account, vendors }: MyVendorsProps) {
    const { vendorCategories } = usePage<SharedData>().props;
    const status = account.status ?? 'pending';
    const [category, setCategory] = useState(ALL_CATEGORIES);

    // The order on screen. It follows the server's order whenever the list itself changes (a menu added or deleted).
    const serverIds = vendors.map((menu) => menu.id);
    const [order, setOrder] = useState(serverIds);
    const [syncedIds, setSyncedIds] = useState(serverIds);

    if (!sameOrder(syncedIds, serverIds)) {
        setSyncedIds(serverIds);
        setOrder(serverIds);
    }

    const [draggingId, setDraggingId] = useState<number | null>(null);
    const [saveState, setSaveState] = useState<SaveState>('idle');
    const [announcement, setAnnouncement] = useState('');
    const list = useRef<HTMLUListElement>(null);
    const rows = useRef(new Map<number, HTMLLIElement>());
    const orderBeforeDrag = useRef<number[]>([]);
    const dragState = useRef<DragState | null>(null);
    // Where each row was on screen just before the order changed, so it can glide from there to its new place.
    const before = useRef<Map<number, number> | null>(null);
    const glides = useRef(new Map<number, Animation>());

    const byId = useMemo(() => new Map(vendors.map((menu) => [menu.id, menu])), [vendors]);
    const ordered = order.map((id) => byId.get(id)).filter((menu): menu is MyMenu => menu !== undefined);

    const categories = useMemo(() => {
        const used = new Set(vendors.map((menu) => menu.category));

        return vendorCategories.filter((name) => used.has(name));
    }, [vendors, vendorCategories]);
    const counts = useMemo(
        () =>
            Object.fromEntries([
                [ALL_CATEGORIES, vendors.length],
                ...categories.map((name) => [name, vendors.filter((menu) => menu.category === name).length]),
            ]),
        [vendors, categories],
    );

    const shown = category === ALL_CATEGORIES ? ordered : ordered.filter((menu) => menu.category === category);
    // The order is one list for every category, so it only changes while the whole list is shown.
    const canReorder = category === ALL_CATEGORIES && vendors.length > 1;

    const save = (ids: number[]) => {
        setSaveState('saving');
        router.put(
            route('my-vendors.reorder'),
            { ids },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => setSaveState('saved'),
                onError: () => {
                    setSaveState('failed');
                    changeOrder(serverIds);
                },
            },
        );
    };

    /** The dragged row sits under the pointer wherever the list has put it. */
    const placeDraggedRow = () => {
        const drag = dragState.current;
        const row = drag ? rows.current.get(drag.id) : undefined;

        if (drag && row) {
            row.style.translate = `0 ${drag.startTop + drag.dy - row.offsetTop}px`;
        }
    };

    const rememberPositions = () => {
        before.current = new Map([...rows.current].map(([id, row]) => [id, row.getBoundingClientRect().top]));
    };

    const changeOrder = (next: number[]) => {
        rememberPositions();
        setOrder(next);
    };

    // FLIP: after the list reorders, every row that moved starts where it was and glides to its new place.
    useLayoutEffect(() => {
        const positions = before.current;
        before.current = null;

        if (positions && !reducedMotion()) {
            rows.current.forEach((row, id) => {
                if (id === dragState.current?.id) {
                    return;
                }

                glides.current.get(id)?.cancel();

                const from = positions.get(id);
                const offset = from === undefined ? 0 : from - row.getBoundingClientRect().top;

                if (Math.abs(offset) >= 1) {
                    glides.current.set(id, row.animate([{ translate: `0 ${offset}px` }, { translate: '0 0' }], { duration: 280, easing: EASE }));
                }
            });
        }

        placeDraggedRow();
    }, [order]);

    /** The row settles into its slot, then flashes the landing page's blue once so the eye finds where it went. */
    const land = (id: number) => {
        const row = rows.current.get(id);

        if (!row) {
            return;
        }

        const lifted = row.style.translate;
        row.style.translate = '';

        if (reducedMotion()) {
            return;
        }

        if (lifted) {
            row.animate([{ translate: lifted }, { translate: '0 0' }], { duration: 240, easing: EASE });
        }

        row.animate([{ backgroundColor: 'rgb(36 76 255 / 0.12)' }, { backgroundColor: 'transparent' }], { duration: 900, easing: EASE });
    };

    const startDrag = (event: PointerEvent<HTMLButtonElement>, id: number) => {
        const row = rows.current.get(id);

        if (event.button !== 0 || !row) {
            return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);
        orderBeforeDrag.current = order;
        dragState.current = { id, startY: event.clientY, startTop: row.offsetTop, dy: 0 };
        setDraggingId(id);
    };

    // The dragged row follows the pointer. Its slot is decided against the other rows stacked without it, so the
    // answer never depends on where the list has just put it and the rows do not flicker back and forth.
    const drag = (event: PointerEvent<HTMLButtonElement>) => {
        const state = dragState.current;
        const row = state ? rows.current.get(state.id) : undefined;

        if (!state || !row) {
            return;
        }

        const listHeight = list.current?.offsetHeight ?? 0;
        state.dy = Math.min(Math.max(event.clientY - state.startY, -state.startTop), listHeight - row.offsetHeight - state.startTop);

        // Where the row's top would be in each slot. It takes the nearest, so it swaps once it covers half of its neighbour.
        const rowTop = state.startTop + state.dy;
        const others = order.filter((id) => id !== state.id);
        const slotTops = [0];

        for (const id of others) {
            slotTops.push(slotTops[slotTops.length - 1] + (rows.current.get(id)?.offsetHeight ?? 0));
        }

        const index = slotTops.reduce((best, top, slot) => (Math.abs(top - rowTop) < Math.abs(slotTops[best] - rowTop) ? slot : best), 0);

        const next = [...others.slice(0, index), state.id, ...others.slice(index)];

        if (sameOrder(next, order)) {
            placeDraggedRow();
        } else {
            changeOrder(next);
        }
    };

    const endDrag = () => {
        const state = dragState.current;

        if (!state) {
            return;
        }

        const menu = byId.get(state.id);
        dragState.current = null;
        setDraggingId(null);
        land(state.id);

        if (!sameOrder(order, orderBeforeDrag.current)) {
            setAnnouncement(`${menu?.name} moved to position ${order.indexOf(state.id) + 1} of ${order.length}.`);
            save(order);
        }
    };

    const cancelDrag = () => {
        const state = dragState.current;

        if (!state) {
            return;
        }

        dragState.current = null;
        rows.current.get(state.id)?.style.removeProperty('translate');
        changeOrder(orderBeforeDrag.current);
        setDraggingId(null);
    };

    const moveWithKeys = (event: KeyboardEvent<HTMLButtonElement>, menu: MyMenu) => {
        const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
        const from = order.indexOf(menu.id);
        const to = from + step;

        if (step === 0) {
            return;
        }

        event.preventDefault();

        if (to < 0 || to >= order.length) {
            return;
        }

        const next = [...order];
        next.splice(from, 1);
        next.splice(to, 0, menu.id);
        changeOrder(next);
        land(menu.id);
        setAnnouncement(`${menu.name} moved to position ${to + 1} of ${next.length}.`);
        save(next);
    };

    const deleteMenu = (menu: MyMenu) => {
        if (confirm(`Delete the menu "${menu.name}" and its reviews?`)) {
            router.delete(route('my-vendors.destroy', menu.id), { preserveScroll: true });
        }
    };

    const uploadButton = (
        <MenuUploadDialog
            trigger={
                <Button variant="outline">
                    <Sparkles />
                    Upload menu (AI)
                </Button>
            }
        />
    );

    const saveText: Record<SaveState, string> = {
        idle: 'Drag a menu by its handle to set the order committees see. With the keyboard, focus the handle and use the arrow keys.',
        saving: 'Saving the new order…',
        saved: 'Order saved. Committees see your menus in this order.',
        failed: 'The order could not be saved. Reload the page and try again.',
    };

    return (
        <AppLayout>
            <Head title="Your offerings" />
            <Heading
                title="Your offerings"
                description="Everything you sell, each with its price per unit, in the order committees see it. Upload your menu file and AI fills them in, or add them one by one."
            >
                {uploadButton}
                <VendorFormDialog
                    mine
                    trigger={
                        <Button>
                            <Plus />
                            Add menu
                        </Button>
                    }
                />
            </Heading>

            <section className="sheet divide-foreground/10 mb-6 divide-y rounded-2xl">
                <div className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:gap-4 sm:px-6">
                    <VendorStatusBadge status={status} className="shrink-0 text-sm" />
                    <div className="space-y-1 text-sm">
                        <p>{accountText[status]}</p>
                        {status === 'rejected' && account.note && (
                            <p>
                                <span className="font-medium">Admin note: </span>
                                {account.note}
                            </p>
                        )}
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-5 py-3.5 sm:px-6">
                    <span className="text-muted-foreground text-sm font-medium">Contact on every menu</span>
                    {account.contact || account.website ? (
                        <ContactLinks contact={account.contact} website={account.website} />
                    ) : (
                        <span className="text-sm">Not set yet. Committees cannot reach you.</span>
                    )}
                    <Link href={route('profile.edit')} className="text-primary ml-auto text-sm font-medium hover:underline">
                        Edit contact
                    </Link>
                </div>
            </section>

            {vendors.length === 0 ? (
                <div className="sheet rounded-2xl px-6 py-10">
                    <p className="font-display text-xl font-semibold">You have not listed a menu yet</p>
                    <p className="text-muted-foreground mt-1 max-w-md text-sm">
                        Upload a PDF or photo of your menu and AI lists every item with its price, or add your first menu by hand. The admin looks at
                        your menus before verifying your account.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                        {uploadButton}
                        <VendorFormDialog
                            mine
                            trigger={
                                <Button>
                                    <Plus />
                                    Add your first menu
                                </Button>
                            }
                        />
                    </div>
                </div>
            ) : (
                <div className="space-y-3">
                    {categories.length > 1 && <CategoryFilter categories={categories} value={category} onChange={setCategory} counts={counts} />}

                    <p id="menu-order-hint" className={cn('text-sm', saveState === 'failed' ? 'text-destructive' : 'text-muted-foreground')}>
                        {canReorder ? saveText[saveState] : vendors.length > 1 ? 'Choose All to change the order of your menus.' : null}
                    </p>
                    <div className="sheet overflow-hidden rounded-2xl">
                        <div className="border-foreground/10 text-muted-foreground flex items-center justify-between gap-4 border-b px-5 py-2.5 text-xs font-medium tracking-wide uppercase sm:px-6">
                            <span>Menu</span>
                            <span>Price per unit</span>
                        </div>
                        <ul key={category} ref={list} className={cn('divide-foreground/10 relative divide-y', draggingId !== null && 'select-none')}>
                            {shown.map((menu, index) => {
                                const isDragging = draggingId === menu.id;

                                return (
                                    <li
                                        key={menu.id}
                                        ref={(row) => {
                                            if (row) {
                                                rows.current.set(menu.id, row);
                                            } else {
                                                rows.current.delete(menu.id);
                                            }
                                        }}
                                        className={cn(
                                            'row-in relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 px-5 py-4 transition-[background-color,box-shadow,scale] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-6',
                                            canReorder && 'pl-11 sm:pl-12',
                                            isDragging && 'bg-background z-10 scale-[1.01] shadow-[0_16px_40px_rgb(92_64_24/0.18)]',
                                        )}
                                        style={{ '--i': index } as CSSProperties}
                                    >
                                        {canReorder && (
                                            <button
                                                type="button"
                                                aria-label={`Move ${menu.name}, position ${index + 1} of ${shown.length}`}
                                                aria-describedby="menu-order-hint"
                                                onPointerDown={(event) => startDrag(event, menu.id)}
                                                onPointerMove={drag}
                                                onPointerUp={endDrag}
                                                onPointerCancel={cancelDrag}
                                                onKeyDown={(event) => moveWithKeys(event, menu)}
                                                className={cn(
                                                    'text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute inset-y-2 left-2 flex w-8 touch-none items-start justify-center rounded-md pt-2.5 transition-colors focus-visible:ring-2 focus-visible:outline-none sm:left-3',
                                                    isDragging ? 'text-primary cursor-grabbing' : 'cursor-grab',
                                                )}
                                            >
                                                <GripVertical className="size-5" />
                                            </button>
                                        )}
                                        <div className="min-w-0">
                                            <p className="text-lg leading-snug font-semibold">{menu.name}</p>
                                            <p className="text-muted-foreground mt-0.5 text-sm">{menu.category}</p>
                                        </div>
                                        <MenuPrice price={menu.price_estimate} unit={menu.unit} />
                                        {menu.description && (
                                            <p className="text-foreground/80 col-span-2 max-w-prose text-base">{menu.description}</p>
                                        )}

                                        <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                                            {menu.status === 'rejected' ? (
                                                <div className="space-y-1 py-1 text-sm">
                                                    <VendorStatusBadge status="rejected" className="text-sm" />
                                                    {menu.admin_note && (
                                                        <p>
                                                            <span className="font-medium">Admin note: </span>
                                                            {menu.admin_note}
                                                        </p>
                                                    )}
                                                    <p className="text-muted-foreground text-sm">Change it and save to show it again.</p>
                                                </div>
                                            ) : (
                                                <>
                                                    {/* "Reviews (0)" already says there are none, so the rating only shows once there is one. */}
                                                    {menu.reviews_count > 0 && <RatingSummary rating={menu.rating} count={menu.reviews_count} />}
                                                    {/* -ml-3 cancels the button's own padding, so its text lines up with the menu name above. */}
                                                    <div className="-ml-3">
                                                        <VendorReviewsDialog vendor={menu} />
                                                    </div>
                                                </>
                                            )}
                                            <div className="ml-auto flex shrink-0 items-center gap-1">
                                                <VendorFormDialog
                                                    mine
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
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>

                    <p className="sr-only" aria-live="polite">
                        {announcement}
                    </p>
                </div>
            )}
        </AppLayout>
    );
}
