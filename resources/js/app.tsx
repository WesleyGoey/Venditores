import '../css/app.css';

import { createInertiaApp, router } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';
import { route as routeFn } from 'ziggy-js';

declare global {
    const route: typeof routeFn;
}

// Form submits stay on the same page when a field is wrong, so the top bar would only look like a page change. The button spinner shows the progress.
router.on('before', (event) => {
    if (event.detail.visit.method !== 'get') {
        event.detail.visit.showProgress = false;
        // A save changes what other pages show, so pages prefetched on hover are stale now.
        router.flushAll();
    }
});

const appName = import.meta.env.VITE_APP_NAME || 'Venditores';

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) => resolvePageComponent(`./pages/${name}.tsx`, import.meta.glob('./pages/**/*.tsx')),
    setup({ el, App, props }) {
        const root = createRoot(el);

        root.render(<App {...props} />);
    },
    progress: {
        color: '#4B5563',
    },
});
