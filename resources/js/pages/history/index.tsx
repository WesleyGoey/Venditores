import Heading from '@/components/heading';
import SortSelect from '@/components/sort-select';
import { EventStatusBadge, ProcurementStatusBadge } from '@/components/status-badges';
import { Input } from '@/components/ui/input';
import VendorReviewsDialog, { type ReviewedVendor } from '@/components/vendor-reviews-dialog';
import AppLayout from '@/layouts/app-layout';
import { formatDate, formatRupiah } from '@/lib/format';
import { type EventStatus, type ProcurementStatus } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';

interface UsedVendor {
    need_id: number;
    /** The accepted quote, which is the order a review belongs to. */
    quote_id: number;
    /** The user's own review of this order. */
    review: { rating: number; comment: string | null } | null;
    category: string;
    name: string;
    contact: string | null;
    price: number;
    procurement_status: ProcurementStatus;
}

interface HistoryEvent {
    id: number;
    name: string;
    event_date: string;
    location: string | null;
    status: EventStatus;
    vendors: UsedVendor[];
}

type EventSort = 'date_desc' | 'date_asc' | 'name_asc' | 'name_desc' | 'spend_desc';

const eventSortOptions: { value: EventSort; label: string }[] = [
    { value: 'date_desc', label: 'Newest first' },
    { value: 'date_asc', label: 'Oldest first' },
    { value: 'name_asc', label: 'Name: A to Z' },
    { value: 'name_desc', label: 'Name: Z to A' },
    { value: 'spend_desc', label: 'Highest spend' },
];

const spend = (event: HistoryEvent) => event.vendors.reduce((sum, vendor) => sum + vendor.price, 0);

type ReviewSummary = Omit<ReviewedVendor, 'id' | 'name'>;

const noReviews: ReviewSummary = { rating: null, reviews_count: 0, reviews: [], my_review: null };

/** Reviews are keyed by the vendor name in lower case, the same key the server uses. */
export default function HistoryIndex({ events, reviews }: { events: HistoryEvent[]; reviews: Record<string, ReviewSummary> }) {
    const [query, setQuery] = useState('');
    const [eventSort, setEventSort] = useState<EventSort>('date_desc');
    const needle = query.trim().toLowerCase();

    const shownEvents = useMemo(() => {
        const compare: Record<EventSort, (a: HistoryEvent, b: HistoryEvent) => number> = {
            date_desc: (a, b) => b.event_date.localeCompare(a.event_date),
            date_asc: (a, b) => a.event_date.localeCompare(b.event_date),
            name_asc: (a, b) => a.name.localeCompare(b.name),
            name_desc: (a, b) => b.name.localeCompare(a.name),
            spend_desc: (a, b) => spend(b) - spend(a),
        };

        return events
            .filter(
                (event) =>
                    needle === '' ||
                    event.name.toLowerCase().includes(needle) ||
                    event.vendors.some((vendor) => vendor.name.toLowerCase().includes(needle) || vendor.category.toLowerCase().includes(needle)),
            )
            .sort(compare[eventSort]);
    }, [events, needle, eventSort]);

    const totalVendors = events.reduce((sum, event) => sum + event.vendors.length, 0);

    return (
        <AppLayout>
            <Head title="History" />
            <Heading
                title="History"
                description={`Vendors chosen per event: ${totalVendors} across ${events.length} event${events.length === 1 ? '' : 's'}.`}
            />
            <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="relative w-full max-w-xs">
                        <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                        <Input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search event, vendor or category"
                            aria-label="Search history"
                            className="pl-8"
                        />
                    </div>
                    <SortSelect value={eventSort} onChange={setEventSort} options={eventSortOptions} />
                </div>

                {shownEvents.length === 0 ? (
                    <p className="sheet text-muted-foreground rounded-2xl px-6 py-10 text-sm">
                        {events.length === 0 ? (
                            <>
                                No events yet, so nothing to look back on.{' '}
                                <Link href={route('events.create')} className="text-foreground font-medium underline underline-offset-4">
                                    Create your first event
                                </Link>
                                .
                            </>
                        ) : (
                            'No event or vendor matches this search.'
                        )}
                    </p>
                ) : (
                    <div className="space-y-4">
                        {shownEvents.map((event) => (
                            <section key={event.id} className="sheet overflow-hidden rounded-2xl">
                                <div className="border-foreground/10 flex flex-wrap items-start justify-between gap-2 border-b px-5 py-4">
                                    <div className="space-y-1">
                                        <Link href={route('events.show', event.id)} className="font-semibold underline-offset-4 hover:underline">
                                            {event.name}
                                        </Link>
                                        <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 text-sm">
                                            <span>{formatDate(event.event_date)}</span>
                                            {event.location && <span>{event.location}</span>}
                                        </div>
                                    </div>
                                    <EventStatusBadge status={event.status} />
                                </div>
                                {event.vendors.length === 0 ? (
                                    <p className="text-muted-foreground px-5 py-4 text-sm">
                                        No vendor chosen yet.{' '}
                                        <Link
                                            href={route('events.show', event.id)}
                                            className="text-foreground font-medium underline underline-offset-4"
                                        >
                                            Open the event
                                        </Link>{' '}
                                        to compare offers and choose one.
                                    </p>
                                ) : (
                                    <ul className="divide-foreground/10 divide-y">
                                        {event.vendors.map((vendor) => (
                                            <li key={vendor.need_id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                                                <div className="min-w-0">
                                                    <p className="font-medium">{vendor.name}</p>
                                                    <p className="text-muted-foreground text-xs">
                                                        {vendor.category}
                                                        {vendor.contact ? ` · ${vendor.contact}` : ''}
                                                    </p>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <span className="text-sm tabular-nums">{formatRupiah(vendor.price)}</span>
                                                    <ProcurementStatusBadge status={vendor.procurement_status} />
                                                    {event.status === 'completed' && (
                                                        <VendorReviewsDialog
                                                            key={`${vendor.quote_id}-${vendor.review?.rating ?? 0}`}
                                                            vendor={{
                                                                name: vendor.name,
                                                                ...(reviews[vendor.name.trim().toLowerCase()] ?? noReviews),
                                                                my_review: vendor.review,
                                                            }}
                                                            quoteId={vendor.quote_id}
                                                        />
                                                    )}
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
