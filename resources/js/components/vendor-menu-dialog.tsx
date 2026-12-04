import { RatingSummary } from '@/components/star-rating';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatRupiah, formatUnitPrice } from '@/lib/format';
import { type VendorGroup } from '@/lib/vendor-groups';
import { type RecommendedVendor } from '@/types';
import { router } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';

interface VendorMenuDialogProps {
    eventId: number;
    vendorNeedId: number;
    vendor: VendorGroup<RecommendedVendor>;
    trigger: ReactNode;
}

/** Check the menus of one vendor, pick several with how many of each, and add each menu as its own quote. */
export default function VendorMenuDialog({ eventId, vendorNeedId, vendor, trigger }: VendorMenuDialogProps) {
    const [open, setOpen] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // Chosen menu id to how many. A menu without a price is still listed in the offer, at no cost.
    const [chosen, setChosen] = useState<Record<number, string>>({});

    // Menus that fit this need come first.
    const menus = [...vendor.menus].sort((a, b) => Number(b.matches_need === true) - Number(a.matches_need === true));
    const picked = menus.filter((menu) => menu.id in chosen);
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
            }}
        >
            <DialogTrigger asChild>{trigger}</DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{vendor.name}</DialogTitle>
                    <DialogDescription>Tick the menus you want and how many of each. Each menu is added as its own quote.</DialogDescription>
                </DialogHeader>

                <ul className="divide-foreground/10 border-foreground/10 divide-y border-y">
                    {menus.map((menu) => {
                        const isChosen = menu.id in chosen;

                        return (
                            <li
                                key={menu.id}
                                className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
                            >
                                <Checkbox
                                    id={`menu-${menu.id}`}
                                    checked={isChosen}
                                    onCheckedChange={(value) => toggle(menu, value === true)}
                                    className="mt-0.5"
                                />
                                <label htmlFor={`menu-${menu.id}`} className="min-w-0 cursor-pointer space-y-0.5">
                                    <span className="block font-medium">{menu.name}</span>
                                    <span className="text-muted-foreground block text-xs">
                                        {menu.category} ·{' '}
                                        {menu.price_estimate !== null ? formatUnitPrice(menu.price_estimate, menu.unit) : 'No price yet'}
                                    </span>
                                    {menu.description && <span className="text-muted-foreground block text-sm">{menu.description}</span>}
                                    <RatingSummary rating={menu.rating} count={menu.reviews_count} />
                                </label>
                                {isChosen && (
                                    <div className="col-start-2 flex items-center gap-2 sm:col-start-3 sm:row-start-1">
                                        <Input
                                            type="number"
                                            min={1}
                                            step={1}
                                            value={chosen[menu.id]}
                                            onChange={(e) => setChosen((current) => ({ ...current, [menu.id]: e.target.value }))}
                                            className="h-9 w-24"
                                            aria-label={`How many ${menu.name}`}
                                        />
                                        <span className="text-muted-foreground text-xs">{menu.unit ?? 'item'}</span>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>

                {error && <p className="text-destructive text-sm">{error}</p>}

                <DialogFooter className="items-center gap-3 sm:justify-between">
                    <p className="text-sm">
                        <span className="text-muted-foreground">
                            {picked.length} {picked.length === 1 ? 'menu' : 'menus'} ·{' '}
                        </span>
                        <span className="font-semibold tabular-nums">{formatRupiah(total)}</span>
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
