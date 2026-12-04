import CategoryFilter, { ALL_CATEGORIES } from '@/components/category-filter';
import { RatingSummary } from '@/components/star-rating';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { MenuPrice } from '@/components/vendor-menu';
import { formatRupiah, formatUnitPrice } from '@/lib/format';
import { cn } from '@/lib/utils';
import { type VendorGroup } from '@/lib/vendor-groups';
import { type RecommendedVendor } from '@/types';
import { router } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';

interface VendorMenuDialogProps {
    eventId: number;
    vendorNeedId: number;
    vendor: VendorGroup<RecommendedVendor>;
    /** The category shown first when the dialog opens, such as the one chosen under Other. */
    initialCategory?: string;
    /** Show the category chips even when the vendor offers one category, so a list narrowed under Other says which one it shows. */
    alwaysShowCategories?: boolean;
    trigger: ReactNode;
}

/**
 * Check the menus of one vendor, pick several with how many of each, and add each menu as its own quote.
 * A vendor with menus in more than one category can be narrowed to one; ticked menus stay ticked while narrowed.
 */
export default function VendorMenuDialog({
    eventId,
    vendorNeedId,
    vendor,
    initialCategory = ALL_CATEGORIES,
    alwaysShowCategories = false,
    trigger,
}: VendorMenuDialogProps) {
    const [open, setOpen] = useState(false);
    const [category, setCategory] = useState(initialCategory);
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // Chosen menu id to how many. A menu without a price is still listed in the offer, at no cost.
    const [chosen, setChosen] = useState<Record<number, string>>({});

    // Menus that fit this need come first.
    const menus = [...vendor.menus].sort((a, b) => Number(b.matches_need === true) - Number(a.matches_need === true));
    const picked = menus.filter((menu) => menu.id in chosen);
    // In the same order as the menus, so the categories that fit this need come first.
    const categories = [...new Set(menus.map((menu) => menu.category))];
    const shownCategory = categories.includes(category) ? category : ALL_CATEGORIES;
    const shown = shownCategory === ALL_CATEGORIES ? menus : menus.filter((menu) => menu.category === shownCategory);
    const counts = Object.fromEntries([
        [ALL_CATEGORIES, menus.length],
        ...categories.map((name) => [name, menus.filter((menu) => menu.category === name).length]),
    ]);
    const lineTotal = (menu: RecommendedVendor) => (menu.price_estimate ?? 0) * Math.max(0, Number(chosen[menu.id] || 0));
    const total = picked.reduce((sum, menu) => sum + lineTotal(menu), 0);

    const missingQuantity = picked.some((menu) => !(Number(chosen[menu.id]) >= 1));

    const toggle = (menu: RecommendedVendor, on: boolean) => {
        setChosen((current) => {
            const next = { ...current };

            if (on) {
                next[menu.id] = '1';
            } else {
                delete next[menu.id];
            }

            return next;
        });
    };

    const addQuotes = () => {
        const vendorContact = [vendor.contact, vendor.website].filter(Boolean).join(' · ');

        // One quote per menu, so the committee compares and chooses each menu on its own.
        const quotes = picked.map((menu) => {
            const quantity = Number(chosen[menu.id] || 0);
            const unit = menu.unit ? ` ${menu.unit}` : '';
            const price =
                menu.price_estimate !== null ? ` × ${formatUnitPrice(menu.price_estimate, menu.unit)} = ${formatRupiah(lineTotal(menu))}` : '';

            return {
                menu_id: menu.id,
                vendor_name: vendor.name,
                vendor_contact: vendorContact,
                price: lineTotal(menu),
                notes: `${menu.name}: ${quantity.toLocaleString('id-ID')}${unit}${price}${menu.description ? `\n${menu.description}` : ''}`,
            };
        });

        setProcessing(true);
        router.post(
            route('events.vendor-needs.menu-quotes.store', [eventId, vendorNeedId]),
            { quotes },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setOpen(false);
                    setChosen({});
                },
                onError: (errors) => setError(Object.values(errors)[0] ?? 'Could not add the quotes.'),
                onFinish: () => setProcessing(false),
            },
        );
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                setOpen(value);
                setError(null);

                if (value) {
                    setCategory(initialCategory);
                }
            }}
        >
            <DialogTrigger asChild>{trigger}</DialogTrigger>
            <DialogContent className="pb-0 sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{vendor.name}</DialogTitle>
                    <DialogDescription>Tick the menus you want and how many of each. Each menu is added as its own quote.</DialogDescription>
                </DialogHeader>

                {(categories.length > 1 || alwaysShowCategories) && (
                    <CategoryFilter categories={categories} value={shownCategory} onChange={setCategory} counts={counts} />
                )}

                <ul key={shownCategory} className="divide-foreground/10 border-foreground/10 -mx-2 divide-y border-y">
                    {shown.map((menu, index) => {
                        const isChosen = menu.id in chosen;

                        return (
                            <li
                                key={menu.id}
                                className={cn(
                                    'row-in grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 rounded-lg px-2 py-4 transition-colors duration-200',
                                    isChosen ? 'bg-white/70 dark:bg-white/10' : 'hover:bg-white/40 dark:hover:bg-white/5',
                                )}
                                style={{ '--i': index } as CSSProperties}
                            >
                                <Checkbox
                                    id={`menu-${menu.id}`}
                                    checked={isChosen}
                                    onCheckedChange={(value) => toggle(menu, value === true)}
                                    className="mt-1 size-5"
                                />
                                <label htmlFor={`menu-${menu.id}`} className="min-w-0 cursor-pointer space-y-0.5">
                                    <span className="block text-base leading-snug font-semibold">{menu.name}</span>
                                    <span className="text-muted-foreground block text-sm">{menu.category}</span>
                                    {menu.description && <span className="text-foreground/80 block pt-1 text-sm">{menu.description}</span>}
                                    <span className="block pt-1">
                                        <RatingSummary rating={menu.rating} count={menu.reviews_count} />
                                    </span>
                                </label>
                                <MenuPrice price={menu.price_estimate} unit={menu.unit} />
                                {/* The quantity opens below a ticked menu instead of appearing at once. */}
                                <div
                                    className={cn(
                                        'col-span-2 col-start-2 grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                                        isChosen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                                    )}
                                    inert={!isChosen}
                                >
                                    <div className="overflow-hidden">
                                        <div className="flex items-center gap-2 pt-3">
                                            <Input
                                                type="number"
                                                min={1}
                                                step={1}
                                                value={chosen[menu.id] ?? ''}
                                                onChange={(e) => setChosen((current) => ({ ...current, [menu.id]: e.target.value }))}
                                                className="h-10 w-28 text-base"
                                                aria-label={`How many ${menu.name}`}
                                            />
                                            <span className="text-muted-foreground text-sm">{menu.unit ?? 'item'}</span>
                                        </div>
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ul>

                {error && <p className="text-destructive text-sm">{error}</p>}

                {/* The total stays in view while a long list scrolls. */}
                <DialogFooter className="bg-background border-foreground/10 sticky bottom-0 -mx-6 items-center gap-3 border-t px-6 py-4 sm:justify-between">
                    <p className="flex items-baseline gap-2">
                        <span className="text-muted-foreground text-sm">
                            {picked.length} {picked.length === 1 ? 'menu' : 'menus'}
                        </span>
                        <span className="font-display text-xl font-semibold tabular-nums">{formatRupiah(total)}</span>
                    </p>
                    <Button onClick={addQuotes} disabled={processing || picked.length === 0 || missingQuantity}>
                        <Plus />
                        {picked.length > 1 ? `Add as ${picked.length} quotes` : 'Add as quote'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
