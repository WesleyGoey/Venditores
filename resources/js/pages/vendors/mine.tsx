import Heading from '@/components/heading';
import MenuUploadDialog from '@/components/menu-upload-dialog';
import { RatingSummary } from '@/components/star-rating';
import { VendorStatusBadge } from '@/components/status-badges';
import { Button } from '@/components/ui/button';
import VendorFormDialog from '@/components/vendor-form-dialog';
import VendorReviewsDialog from '@/components/vendor-reviews-dialog';
import AppLayout from '@/layouts/app-layout';
import { formatUnitPrice } from '@/lib/format';
import { linkLabel } from '@/lib/social';
import { type RecommendedVendor, type VendorReview, type VendorStatus } from '@/types';
import { Head, router } from '@inertiajs/react';
import { ExternalLink, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';

type MyMenu = RecommendedVendor & {
    /** A menu is only rejected on its own when the admin did so before accounts were approved as a whole. */
    status: VendorStatus;
    admin_note: string | null;
    reviews: VendorReview[];
    my_review: null;
};

interface MyVendorsProps {
    /** Whether the admin approved this vendor account, and the reason when it did not. */
    account: { status: VendorStatus | null; note: string | null };
    vendors: MyMenu[];
}

const accountText: Record<VendorStatus, string> = {
    pending: 'The admin is checking your account. Add your menus now: committees see them as soon as you are approved.',
    approved: 'Your account is approved. Committees see every menu you save right away.',
    rejected: 'Your account was not approved. Fix your menus as the note says; saving a menu sends your account to the admin again.',
};

/** What a vendor account sees: whether the admin approved it, the menus it listed, and what committees wrote about each one. */
export default function MyVendors({ account, vendors }: MyVendorsProps) {
    const status = account.status ?? 'pending';
    const contact = vendors.find((menu) => menu.contact)?.contact ?? '';
    const website = vendors.find((menu) => menu.website)?.website ?? '';

    const deleteMenu = (menu: MyMenu) => {
        if (confirm(`Delete the menu "${menu.name}" and its reviews?`)) {
            router.delete(route('my-vendors.destroy', menu.id), { preserveScroll: true });
        }
    };

    const uploadButton = (
        <MenuUploadDialog
            contact={contact}
            website={website}
            trigger={
                <Button variant="outline">
                    <Sparkles />
                    Upload menu (AI)
                </Button>
            }
        />
    );

    return (
        <AppLayout>
            <Head title="My menus" />
            <Heading
                title="My menus"
                description="List what you sell, each with its price per unit. Upload your menu file and AI fills them in, or add them one by one. Committee reviews show up here."
            >
                <div className="flex flex-wrap gap-2">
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
                </div>
            </Heading>

            <div className="sheet mb-4 flex flex-col gap-2 rounded-2xl px-5 py-4 sm:flex-row sm:items-start sm:gap-4 sm:px-6">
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

            {vendors.length === 0 ? (
                <div className="sheet rounded-2xl px-6 py-10">
                    <p className="font-display text-xl font-semibold">You have not listed a menu yet</p>
                    <p className="text-muted-foreground mt-1 max-w-md text-sm">
                        Upload a PDF or photo of your menu and AI lists every item with its price, or add your first menu by hand. The admin looks at
                        your menus before approving your account.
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
                <ul className="sheet divide-foreground/10 divide-y overflow-hidden rounded-2xl">
                    {vendors.map((menu) => (
                        <li key={menu.id} className="grid gap-4 px-5 py-5 sm:px-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto] lg:items-start">
                            <div className="min-w-0 space-y-1">
                                <p className="text-lg leading-snug font-semibold">{menu.name}</p>
                                <p className="text-muted-foreground text-xs">{menu.category}</p>
                                {menu.description && <p className="max-w-prose text-sm">{menu.description}</p>}
                                <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
                                    {menu.price_estimate !== null && <span>{formatUnitPrice(menu.price_estimate, menu.unit)}</span>}
                                    {menu.contact && <span>{menu.contact}</span>}
                                    {menu.website && (
                                        <a
                                            href={menu.website}
                                            target="_blank"
                                            rel="noreferrer noopener"
                                            className="text-primary inline-flex items-center gap-1 hover:underline"
                                        >
                                            <ExternalLink className="size-3" />
                                            {linkLabel(menu.website)}
                                        </a>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-2">
                                {menu.status === 'rejected' ? (
                                    <>
                                        <VendorStatusBadge status="rejected" className="text-sm" />
                                        {menu.admin_note && (
                                            <p className="text-sm">
                                                <span className="font-medium">Admin note: </span>
                                                {menu.admin_note}
                                            </p>
                                        )}
                                        <p className="text-muted-foreground text-xs">Change it and save to show it again.</p>
                                    </>
                                ) : (
                                    <div className="space-y-1">
                                        <RatingSummary rating={menu.rating} count={menu.reviews_count} />
                                        <VendorReviewsDialog vendor={menu} />
                                    </div>
                                )}
                            </div>

                            <div className="flex gap-1">
                                <VendorFormDialog
                                    mine
                                    vendor={menu}
                                    trigger={
                                        <Button variant="ghost" size="icon" className="size-9" aria-label={`Edit ${menu.name}`}>
                                            <Pencil />
                                        </Button>
                                    }
                                />
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-9"
                                    aria-label={`Delete ${menu.name}`}
                                    onClick={() => deleteMenu(menu)}
                                >
                                    <Trash2 />
                                </Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </AppLayout>
    );
}
