import { type RecommendedVendor } from '@/types';

/** One vendor with the menus it offers. Menus the admin added without an account are each their own vendor. */
export interface VendorGroup<T extends RecommendedVendor = RecommendedVendor> {
    key: string;
    name: string;
    contact: string | null;
    website: string | null;
    menus: T[];
    categories: string[];
    /** Average of the menu ratings, weighted by their review counts. */
    rating: number | null;
    reviews_count: number;
    /** The cheapest menu, so sorting by price compares where each vendor starts. */
    price_estimate: number | null;
    matches_need: boolean;
}

export function groupMenus<T extends RecommendedVendor>(menus: T[]): VendorGroup<T>[] {
    const groups = new Map<string, T[]>();

    for (const menu of menus) {
        const key = menu.owner_id != null ? `vendor-${menu.owner_id}` : `menu-${menu.id}`;
        groups.set(key, [...(groups.get(key) ?? []), menu]);
    }

    return [...groups].map(([key, items]) => {
        const rated = items.filter((menu) => menu.rating !== null && menu.reviews_count > 0);
        const count = rated.reduce((sum, menu) => sum + menu.reviews_count, 0);
        const prices = items.map((menu) => menu.price_estimate).filter((price): price is number => price !== null);

        return {
            key,
            name: items[0].owner ?? items[0].name,
            contact: items.find((menu) => menu.contact)?.contact ?? null,
            website: items.find((menu) => menu.website)?.website ?? null,
            menus: items,
            categories: [...new Set(items.map((menu) => menu.category))],
            rating: count > 0 ? Math.round((rated.reduce((sum, menu) => sum + (menu.rating ?? 0) * menu.reviews_count, 0) / count) * 10) / 10 : null,
            reviews_count: count,
            price_estimate: prices.length > 0 ? Math.min(...prices) : null,
            matches_need: items.some((menu) => menu.matches_need === true),
        };
    });
}
