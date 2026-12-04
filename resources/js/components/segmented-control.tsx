import { cn } from '@/lib/utils';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export interface Segment<T extends string> {
    value: T;
    label: ReactNode;
    /** Shown after the label, dimmed. */
    count?: number;
}

interface SegmentedControlProps<T extends string> {
    segments: Segment<T>[];
    value: T;
    onChange: (value: T) => void;
    label: string;
    className?: string;
}

/**
 * Two or three mutually exclusive views, such as Verified and History. The ink thumb slides to the chosen segment,
 * so the switch reads as one control changing state rather than two buttons swapping colour.
 */
export default function SegmentedControl<T extends string>({ segments, value, onChange, label, className }: SegmentedControlProps<T>) {
    const container = useRef<HTMLDivElement>(null);
    const buttons = useRef(new Map<T, HTMLButtonElement>());
    const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null);

    // Measured after every render and whenever the control resizes (a late web font, a count that grows).
    useLayoutEffect(() => {
        const measure = () => {
            const active = buttons.current.get(value);

            if (active) {
                const next = { left: active.offsetLeft, width: active.offsetWidth };
                setThumb((current) => (current && current.left === next.left && current.width === next.width ? current : next));
            }
        };

        measure();

        const observer = new ResizeObserver(measure);

        if (container.current) {
            observer.observe(container.current);
        }

        return () => observer.disconnect();
    });

    return (
        <div
            ref={container}
            role="tablist"
            aria-label={label}
            className={cn(
                'relative inline-flex self-start rounded-xl border border-white/70 bg-white/40 p-1 text-sm dark:border-white/10 dark:bg-white/5',
                className,
            )}
        >
            {thumb && (
                <span
                    aria-hidden
                    className="bg-foreground absolute inset-y-1 left-0 rounded-lg transition-[translate,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                    style={{ translate: `${thumb.left}px 0`, width: thumb.width }}
                />
            )}
            {segments.map((segment) => {
                const isActive = segment.value === value;

                return (
                    <button
                        key={segment.value}
                        ref={(button) => {
                            if (button) {
                                buttons.current.set(segment.value, button);
                            } else {
                                buttons.current.delete(segment.value);
                            }
                        }}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => onChange(segment.value)}
                        className={cn(
                            'focus-visible:ring-ring relative min-h-8 cursor-pointer rounded-lg px-3.5 py-1 font-medium whitespace-nowrap transition-colors duration-200 focus-visible:ring-2 focus-visible:outline-none',
                            isActive ? 'text-background' : 'text-muted-foreground hover:text-foreground',
                            // Before the thumb is measured, the active segment carries its own fill.
                            isActive && !thumb && 'bg-foreground',
                        )}
                    >
                        {segment.label}
                        {segment.count !== undefined && <span className="ml-1.5 tabular-nums opacity-70">{segment.count}</span>}
                    </button>
                );
            })}
        </div>
    );
}
