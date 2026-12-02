import InputError from '@/components/input-error';
import { RatingSummary, Stars } from '@/components/star-rating';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatDate } from '@/lib/format';
import { type SharedData, type VendorReview } from '@/types';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { FormEventHandler, type ReactNode } from 'react';

export interface ReviewedVendor {
    /** Recommended vendors have an id. Vendors users entered themselves only have a name. */
    id?: number;
    name: string;
    rating: number | null;
    reviews_count: number;
    /** `event` is set on the viewer's own reviews: the event the order was for. */
    reviews: (VendorReview & { event?: string | null })[];
    my_review: { rating: number; comment: string | null } | null;
}

/**
 * Everyone reads a vendor's reviews here. Writing one only happens from History, where `quoteId` names the order
 * being reviewed and `vendor.my_review` is the user's review of that order.
 */
export default function VendorReviewsDialog({ vendor, quoteId, trigger }: { vendor: ReviewedVendor; quoteId?: number; trigger?: ReactNode }) {
    // Admins and vendor accounts read reviews but never write them.
    const { is_admin, is_vendor } = usePage<SharedData>().props.auth.user;
    const isReviewer = !is_admin && !is_vendor;
    const { data, setData, put, processing, errors } = useForm({
        rating: vendor.my_review?.rating ?? 0,
        comment: vendor.my_review?.comment ?? '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        put(route('quotes.review.store', quoteId), { preserveScroll: true });
    };

    const remove = () => {
        router.delete(route('quotes.review.destroy', quoteId), {
            preserveScroll: true,
            onSuccess: () => setData({ rating: 0, comment: '' }),
        });
    };

    return (
        <Dialog>
            <DialogTrigger asChild>
                {trigger ?? (
                    <Button variant="ghost" size="sm">
                        Reviews ({vendor.reviews_count})
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{vendor.name}</DialogTitle>
                    <DialogDescription asChild>
                        <div>
                            <RatingSummary rating={vendor.rating} count={vendor.reviews_count} />
                        </div>
                    </DialogDescription>
                </DialogHeader>

                {isReviewer && quoteId === undefined && (
                    <p className="text-muted-foreground text-sm">
                        Ordered this vendor?{' '}
                        <Link href={route('history')} className="text-foreground font-medium underline underline-offset-4">
                            Review it from your History
                        </Link>{' '}
                        once the event is completed.
                    </p>
                )}

                {isReviewer && quoteId !== undefined && (
                    <form onSubmit={submit} className="bg-muted/50 space-y-3 rounded-lg border p-4">
                        <div className="grid gap-1.5">
                            <Label required>
                                {vendor.my_review ? 'Your review of this order (you can change it)' : 'Review this order (one review per order)'}
                            </Label>
                            <Stars value={data.rating} onChange={(rating) => setData('rating', rating)} size="size-5" />
                            <InputError message={errors.rating} />
                        </div>
                        <Textarea
                            rows={3}
                            value={data.comment}
                            onChange={(e) => setData('comment', e.target.value)}
                            placeholder="How was working with them? (optional)"
                            aria-label="Comment"
                        />
                        <InputError message={errors.comment} />
                        <div className="flex gap-2">
                            <Button size="sm" disabled={processing || data.rating === 0}>
                                Save review
                            </Button>
                            {vendor.my_review && (
                                <Button type="button" size="sm" variant="ghost" onClick={remove}>
                                    Delete
                                </Button>
                            )}
                        </div>
                    </form>
                )}

                {vendor.reviews.length === 0 ? (
                    <p className="text-muted-foreground text-sm">No reviews yet.</p>
                ) : (
                    <ul className="divide-y">
                        {vendor.reviews.map((review) => (
                            <li key={review.id} className="space-y-1 py-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-medium">
                                        {review.user}
                                        {review.event && <span className="text-muted-foreground font-normal"> · for {review.event}</span>}
                                    </span>
                                    <span className="text-muted-foreground text-xs">{formatDate(review.created_at)}</span>
                                </div>
                                <Stars value={review.rating} size="size-3.5" />
                                {review.comment && <p className="text-sm whitespace-pre-line">{review.comment}</p>}
                            </li>
                        ))}
                    </ul>
                )}
            </DialogContent>
        </Dialog>
    );
}
