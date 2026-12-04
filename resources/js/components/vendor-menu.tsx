import { formatRupiah } from '@/lib/format';
import { linkLabel } from '@/lib/social';
import { cn } from '@/lib/utils';
import { ExternalLink } from 'lucide-react';

/** How to reach a vendor: its contact as text and its link in the one live blue. Renders nothing when both are empty. */
export function ContactLinks({ contact, website, className }: { contact: string | null; website: string | null; className?: string }) {
    if (!contact && !website) {
        return null;
    }

    return (
        <div className={cn('text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-sm', className)}>
            {contact && <span>{contact}</span>}
            {website && (
                <a href={website} target="_blank" rel="noreferrer noopener" className="text-primary inline-flex items-center gap-1 hover:underline">
                    <ExternalLink className="size-3.5" />
                    {linkLabel(website)}
                </a>
            )}
        </div>
    );
}

/** A menu's price per unit set as a figure: the amount in the display face, the unit after it. "~" marks a price without a unit. */
export function MenuPrice({ price, unit, className }: { price: number | null; unit: string | null; className?: string }) {
    return (
        <p className={cn('text-right leading-snug whitespace-nowrap tabular-nums', className)}>
            {price === null ? (
                <span className="text-muted-foreground text-sm">No price</span>
            ) : (
                <>
                    <span className="font-display text-lg font-semibold">
                        {unit ? '' : '~ '}
                        {formatRupiah(price)}
                    </span>
                    {unit && <span className="text-muted-foreground text-sm"> / {unit}</span>}
                </>
            )}
        </p>
    );
}
