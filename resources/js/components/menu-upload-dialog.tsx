import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { xsrfToken } from '@/lib/xsrf';
import { type SharedData } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { LoaderCircle, Sparkles } from 'lucide-react';
import { useState, type ChangeEvent, type ReactNode } from 'react';

interface MenuRow {
    keep: boolean;
    name: string;
    category: string;
    description: string;
    price_estimate: string;
    unit: string;
}

interface ReadMenu {
    name: string;
    category: string;
    description: string | null;
    price_estimate: number | null;
    unit: string | null;
}

/**
 * A vendor uploads its menu or price list, Gemini reads it into menus, and the vendor checks them before saving.
 * The contact and link are the same for every menu of one vendor, so they are asked once.
 */
export default function MenuUploadDialog({ contact, website, trigger }: { contact: string; website: string; trigger: ReactNode }) {
    const { vendorCategories } = usePage<SharedData>().props;
    const [open, setOpen] = useState(false);
    const [reading, setReading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [rows, setRows] = useState<MenuRow[]>([]);
    const [shared, setShared] = useState({ contact, website });

    const kept = rows.filter((row) => row.keep);

    const reset = () => {
        setRows([]);
        setMessage(null);
        setErrors({});
    };

    const update = (index: number, change: Partial<MenuRow>) =>
        setRows((current) => current.map((row, i) => (i === index ? { ...row, ...change } : row)));

    const read = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';

        if (!file) {
            return;
        }

        reset();
        setReading(true);

        try {
            const body = new FormData();
            body.append('menu', file);

            const response = await fetch(route('my-vendors.extract'), {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-XSRF-TOKEN': xsrfToken() },
                body,
            });
            const found = await response.json().catch(() => ({}));

            if (!response.ok) {
                setMessage(found.errors?.menu?.[0] ?? found.message ?? 'Could not read the menu. Add your menus by hand instead.');

                return;
            }

            const menus: ReadMenu[] = found.menus ?? [];
            setRows(
                menus.map((menu) => ({
                    keep: true,
                    name: menu.name,
                    category: menu.category,
                    description: menu.description ?? '',
                    price_estimate: menu.price_estimate !== null ? String(menu.price_estimate) : '',
                    unit: menu.unit ?? '',
                })),
            );
            setMessage(menus.length === 0 ? 'No menu items were found in this file. Try a clearer photo or a PDF.' : null);
        } catch {
            setMessage('Could not read the menu. Check your connection and try again.');
        } finally {
            setReading(false);
        }
    };

    const save = () => {
        setSaving(true);
        router.post(
            route('my-vendors.store-many'),
            {
                menus: kept.map((row) => ({
                    name: row.name,
                    category: row.category,
                    description: row.description || null,
                    price_estimate: row.price_estimate === '' ? null : Number(row.price_estimate),
                    unit: row.unit || null,
                    contact: shared.contact || null,
                    website: shared.website || null,
                })),
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setOpen(false);
                    reset();
                },
                onError: (found) => setErrors(found),
                onFinish: () => setSaving(false),
            },
        );
    };

    // Errors come back per kept row ("menus.2.unit"); show them on the row they belong to.
    const rowError = (index: number) => {
        const position = kept.indexOf(rows[index]);

        return Object.entries(errors)
            .filter(([key]) => key.startsWith(`menus.${position}.`))
            .map(([, text]) => text)
            .join(' ');
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                setOpen(value);

                if (!value) {
                    reset();
                }
            }}
        >
            <DialogTrigger asChild>{trigger}</DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Upload your menu</DialogTitle>
                    <DialogDescription>
                        Upload a PDF or a photo of your menu or price list. AI reads every item and its price. Check them, fix anything wrong, then
                        save.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-2">
                    <Label htmlFor="menu-file">Menu file (PDF, JPG, PNG or WEBP, up to 10 MB)</Label>
                    <Input id="menu-file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={read} disabled={reading} />
                    {reading && (
                        <p className="text-muted-foreground inline-flex items-center gap-2 text-sm">
                            <LoaderCircle className="size-4 animate-spin" />
                            Reading your menu. This can take up to a minute.
                        </p>
                    )}
                    {message && <p className="text-sm">{message}</p>}
                </div>

                {rows.length > 0 && (
                    <>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid content-start gap-2">
                                <Label htmlFor="menu-contact">Contact for every menu</Label>
                                <Input
                                    id="menu-contact"
                                    value={shared.contact}
                                    onChange={(e) => setShared({ ...shared, contact: e.target.value })}
                                    placeholder="Phone or email"
                                />
                            </div>
                            <div className="grid content-start gap-2">
                                <Label htmlFor="menu-website">Social media or website</Label>
                                <Input
                                    id="menu-website"
                                    type="url"
                                    value={shared.website}
                                    onChange={(e) => setShared({ ...shared, website: e.target.value })}
                                    placeholder="https://instagram.com/vendor"
                                />
                            </div>
                        </div>

                        <ul className="divide-foreground/10 border-foreground/10 divide-y border-y">
                            {rows.map((row, index) => (
                                <li key={index} className={`grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-3 ${row.keep ? '' : 'opacity-50'}`}>
                                    <Checkbox
                                        checked={row.keep}
                                        onCheckedChange={(value) => update(index, { keep: value === true })}
                                        className="mt-2.5"
                                        aria-label={`Save ${row.name}`}
                                    />
                                    <div className="grid gap-2 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
                                        <Input
                                            value={row.name}
                                            onChange={(e) => update(index, { name: e.target.value })}
                                            aria-label="Menu name"
                                            required
                                        />
                                        <Select value={row.category} onValueChange={(category) => update(index, { category })}>
                                            <SelectTrigger aria-label="Category">
                                                <SelectValue placeholder="Category" />
                                            </SelectTrigger>
                                            <SelectContent className="max-h-72">
                                                {vendorCategories.map((category) => (
                                                    <SelectItem key={category} value={category}>
                                                        {category}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <Input
                                            type="number"
                                            min={0}
                                            step={1}
                                            value={row.price_estimate}
                                            onChange={(e) => update(index, { price_estimate: e.target.value })}
                                            placeholder="Price (Rp)"
                                            aria-label="Price per unit"
                                        />
                                        <Input
                                            value={row.unit}
                                            onChange={(e) => update(index, { unit: e.target.value })}
                                            placeholder="Unit"
                                            maxLength={50}
                                            aria-label="Unit"
                                        />
                                        {row.description && <p className="text-muted-foreground text-xs sm:col-span-4">{row.description}</p>}
                                        {row.keep && <InputError message={rowError(index)} className="sm:col-span-4" />}
                                    </div>
                                </li>
                            ))}
                        </ul>
                        <InputError message={errors.menus} />
                    </>
                )}

                <DialogFooter>
                    <Button onClick={save} disabled={saving || reading || kept.length === 0}>
                        <Sparkles />
                        Save {kept.length} {kept.length === 1 ? 'menu' : 'menus'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
