import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatUnitPrice } from '@/lib/format';
import { type RecommendedVendor, type SharedData } from '@/types';
import { useForm, usePage } from '@inertiajs/react';
import { FormEventHandler, ReactNode, useState } from 'react';

type VendorFormData = {
    name: string;
    category: string;
    description: string;
    contact: string;
    website: string;
    price_estimate: string;
    unit: string;
};

/**
 * Edit a menu of a verified vendor (the admin), or add and edit a menu (mine: a vendor account).
 * Only vendor accounts add new ones. A vendor account's contact and link belong to the account, so only menus the
 * admin added itself have them here.
 */
export default function VendorFormDialog({ vendor, mine = false, trigger }: { vendor?: RecommendedVendor; mine?: boolean; trigger: ReactNode }) {
    const { vendorCategories } = usePage<SharedData>().props;
    const [open, setOpen] = useState(false);
    const isEditing = vendor !== undefined;
    const hasOwnContact = !mine && vendor?.owner_id == null;

    const { data, setData, post, patch, processing, errors, reset, clearErrors, setError } = useForm<VendorFormData>({
        name: vendor?.name ?? '',
        category: vendor?.category ?? '',
        description: vendor?.description ?? '',
        contact: vendor?.contact ?? '',
        website: vendor?.website ?? '',
        price_estimate: vendor?.price_estimate != null ? String(vendor.price_estimate) : '',
        unit: vendor?.unit ?? '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        // A Select can't use the native `required` check.
        if (!data.category) {
            setError('category', 'Choose a category.');

            return;
        }

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setOpen(false);

                if (!isEditing) {
                    reset();
                }
            },
        };

        if (isEditing) {
            patch(route(mine ? 'my-vendors.update' : 'vendors.update', vendor.id), options);
        } else {
            post(route('my-vendors.store'), options);
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                setOpen(value);
                clearErrors();
            }}
        >
            <DialogTrigger asChild>{trigger}</DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{mine ? (isEditing ? 'Edit menu' : 'Add menu') : 'Edit menu'}</DialogTitle>
                    <DialogDescription>
                        {mine
                            ? 'Once the admin verifies your account, committees see it on vendor needs with the same category.'
                            : 'Users see it on vendor needs with the same category.'}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid content-start gap-2">
                            <Label htmlFor="vendor-name" required>
                                Menu name
                            </Label>
                            <Input id="vendor-name" value={data.name} onChange={(e) => setData('name', e.target.value)} required />
                            <InputError message={errors.name} />
                        </div>
                        <div className="grid content-start gap-2">
                            <Label htmlFor="vendor-category" required>
                                Category
                            </Label>
                            <Select
                                value={data.category}
                                onValueChange={(category) => {
                                    setData('category', category);
                                    clearErrors('category');
                                }}
                            >
                                <SelectTrigger id="vendor-category" aria-label="Category">
                                    <SelectValue placeholder="Choose a category" />
                                </SelectTrigger>
                                <SelectContent className="max-h-72">
                                    {vendorCategories.map((category) => (
                                        <SelectItem key={category} value={category}>
                                            {category}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.category} />
                        </div>
                    </div>
                    <div className="grid content-start gap-2">
                        <Label htmlFor="vendor-description">{mine ? 'Description' : 'What they offer'}</Label>
                        <Textarea
                            id="vendor-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                        />
                        <InputError message={errors.description} />
                    </div>
                    {hasOwnContact && (
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="grid content-start gap-2">
                                <Label htmlFor="vendor-contact">Contact</Label>
                                <Input
                                    id="vendor-contact"
                                    value={data.contact}
                                    onChange={(e) => setData('contact', e.target.value)}
                                    placeholder="Phone or email"
                                />
                                <InputError message={errors.contact} />
                            </div>
                            <div className="grid content-start gap-2">
                                <Label htmlFor="vendor-website">Social media or website</Label>
                                <Input
                                    id="vendor-website"
                                    type="url"
                                    value={data.website}
                                    onChange={(e) => setData('website', e.target.value)}
                                    placeholder="https://instagram.com/vendor"
                                />
                                <InputError message={errors.website} />
                            </div>
                        </div>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid content-start gap-2">
                            <Label htmlFor="vendor-price">Price per unit (Rp)</Label>
                            <Input
                                id="vendor-price"
                                type="number"
                                min={0}
                                step={1}
                                value={data.price_estimate}
                                onChange={(e) => setData('price_estimate', e.target.value)}
                            />
                            {data.price_estimate !== '' && (
                                <p className="text-muted-foreground text-xs">
                                    {formatUnitPrice(Number(data.price_estimate), data.unit.trim() || null)}
                                </p>
                            )}
                            <InputError message={errors.price_estimate} />
                        </div>
                        <div className="grid content-start gap-2">
                            <Label htmlFor="vendor-unit" required={data.price_estimate !== ''}>
                                Unit
                            </Label>
                            <Input
                                id="vendor-unit"
                                value={data.unit}
                                onChange={(e) => setData('unit', e.target.value)}
                                required={data.price_estimate !== ''}
                                maxLength={50}
                                placeholder="box, pax, hour"
                            />
                            <InputError message={errors.unit} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button disabled={processing}>{isEditing ? 'Save' : 'Save menu'}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
