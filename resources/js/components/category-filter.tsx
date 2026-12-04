import { cn } from '@/lib/utils';

/** The chip that shows every category. */
export const ALL_CATEGORIES = 'All';

interface CategoryFilterProps {
    /** The categories to offer, without "All". */
    categories: string[];
    value: string;
    onChange: (value: string) => void;
    /** How many items each chip leaves, shown after its name. "All" is keyed by ALL_CATEGORIES. */
    counts?: Record<string, number>;
    label?: string;
    className?: string;
}

/** One row of category chips. Used wherever a list can be narrowed to one category, so every page filters the same way. */
export default function CategoryFilter({ categories, value, onChange, counts, label = 'Filter by category', className }: CategoryFilterProps) {
    return (
        <div className={cn('flex flex-wrap gap-2', className)} role="group" aria-label={label}>
            {[ALL_CATEGORIES, ...categories].map((name) => (
                <button
                    key={name}
                    type="button"
                    onClick={() => onChange(name)}
                    aria-pressed={value === name}
                    className={cn(
                        'focus-visible:ring-ring inline-flex min-h-10 cursor-pointer items-center rounded-lg border px-4 py-2 text-sm font-medium transition-[background-color,border-color,color,scale] duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] motion-reduce:transition-none',
                        value === name
                            ? 'border-foreground bg-foreground text-background'
                            : 'border-foreground/15 hover:border-foreground/30 bg-white/45 hover:bg-white/80 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10',
                    )}
                >
                    {name}
                    {counts?.[name] !== undefined && <span className="ml-1.5 tabular-nums opacity-60">{counts[name]}</span>}
                </button>
            ))}
        </div>
    );
}
