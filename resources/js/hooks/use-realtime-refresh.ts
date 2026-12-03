import { type SharedData } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { useEffect } from 'react';

/** Changes that arrive together (one save can touch several rows) cause a single reload. */
const RELOAD_DELAY_MS = 400;

/** Anyone holding the public Realtime key can send pings, so a flood of them still reloads a tab only this often. */
const MIN_RELOAD_INTERVAL_MS = 3000;

/**
 * Keeps the open page in step with the database. Laravel pings a Supabase Realtime Broadcast
 * channel after data changes, and the page reloads its props when the ping arrives.
 * The ping carries no data, so what a user sees is still decided by Laravel.
 */
export function useRealtimeRefresh(): void {
    const { realtime } = usePage<SharedData>().props;
    const connectionKey = realtime ? `${realtime.url}|${realtime.key}|${realtime.topics.join(',')}` : null;

    useEffect(() => {
        if (!realtime) {
            return;
        }

        let timer: number | undefined;
        let cleanup = () => {};
        let cancelled = false;

        let lastReload = 0;
        let missedWhileHidden = false;
        let visiting = false;
        let waitingForVisit = false;

        const reload = () => {
            if (document.hidden) {
                missedWhileHidden = true;

                return;
            }

            window.clearTimeout(timer);
            const wait = Math.max(RELOAD_DELAY_MS, MIN_RELOAD_INTERVAL_MS - (Date.now() - lastReload));
            timer = window.setTimeout(() => {
                // A visit in progress, such as the redirect after deleting an event, decides which page is current.
                // Reloading now would reload the page that is being left, and that page may no longer exist.
                if (visiting) {
                    waitingForVisit = true;

                    return;
                }

                lastReload = Date.now();
                // The other pages the user may open next are stale as well, so they are fetched fresh.
                router.flushAll();
                router.reload({ async: true });
            }, wait);
        };

        const removeStart = router.on('start', () => {
            visiting = true;
        });
        const removeFinish = router.on('finish', () => {
            visiting = false;

            if (waitingForVisit) {
                waitingForVisit = false;
                reload();
            }
        });

        const catchUp = () => {
            if (!document.hidden && missedWhileHidden) {
                missedWhileHidden = false;
                reload();
            }
        };

        document.addEventListener('visibilitychange', catchUp);

        import('@supabase/supabase-js')
            .then(({ createClient }) => {
                if (cancelled) {
                    return;
                }

                const supabase = createClient(realtime.url, realtime.key, { auth: { persistSession: false, autoRefreshToken: false } });

                realtime.topics.forEach((topic) => {
                    let connectedBefore = false;

                    supabase
                        .channel(topic)
                        .on('broadcast', { event: 'changed' }, reload)
                        .subscribe((status) => {
                            if (status !== 'SUBSCRIBED') {
                                return;
                            }

                            // Pings sent while the connection was down are gone, so a reconnect reloads once to catch up.
                            if (connectedBefore) {
                                reload();
                            }

                            connectedBefore = true;
                        });
                });

                cleanup = () => void supabase.removeAllChannels();
            })
            .catch((error) => console.error('Realtime could not start:', error));

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
            document.removeEventListener('visibilitychange', catchUp);
            removeStart();
            removeFinish();
            cleanup();
        };
        // Reconnect only when the connection itself changes, not on every page visit.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [connectionKey]);
}
