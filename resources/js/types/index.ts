export interface Auth {
    user: User;
}

export interface SharedData {
    name: string;
    /** The event vendor categories, same list the server validates against. */
    vendorCategories: string[];
    auth: Auth;
    flash: FlashMessages;
    /** Supabase Realtime connection, or null when realtime is off. */
    realtime: { url: string; key: string; topics: string[] } | null;
    [key: string]: unknown;
}

export interface User {
    id: number;
    name: string;
    /** Only vendor accounts have one. It is the name others see. */
    company_name: string | null;
    /** Vendor accounts give how to reach them once; every menu they list shows it. */
    vendor_contact?: string | null;
    vendor_website?: string | null;
    email: string;
    avatar?: string;
    is_admin: boolean;
    is_vendor: boolean;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
    [key: string]: unknown; // This allows for additional properties...
}

export interface FlashMessages {
    success?: string | null;
    error?: string | null;
}

export type EventStatus = 'ongoing' | 'completed';
export type ProcurementStatus = 'drafting' | 'searching' | 'deal';
export type QuoteStatus = 'pending' | 'accepted' | 'rejected';
export type VendorStatus = 'pending' | 'approved' | 'rejected';
export type RiskLevel = 'passed' | 'urgent' | 'warning' | 'low';

export interface Option<T extends string = string> {
    value: T;
    label: string;
}

export interface VenditoresEvent {
    id: number;
    name: string;
    event_date: string;
    location: string | null;
    total_budget: number;
    description: string | null;
    proposal_original_name: string | null;
    has_proposal: boolean;
    status: EventStatus;
    summary: string | null;
    scale: 'small' | 'medium' | 'large' | null;
    estimated_attendees: number | null;
    analyzed_at: string | null;
    vendor_needs: VendorNeed[];
}

export interface VendorNeed {
    id: number;
    event_id: number;
    category: string;
    specification: string | null;
    allocated_budget: number;
    allocation_basis_points: number | null;
    is_vital: boolean;
    procurement_status: ProcurementStatus;
    quotes_count?: number;
    quotes_max_match_score?: number | null;
    quotes?: Quote[];
}

export interface Quote {
    id: number;
    vendor_need_id: number;
    vendor_name: string;
    vendor_contact: string | null;
    price: number;
    notes: string | null;
    status: QuoteStatus;
    spec_score: number | null;
    budget_score: number | null;
    match_score: number | null;
    match_reason: string | null;
    matched_at: string | null;
}

export interface RiskAssessment {
    level: RiskLevel;
    days_remaining: number;
    unsecured_needs: number;
    unsecured_vital_needs: string[];
}

export interface RecommendedVendor {
    id: number;
    name: string;
    category: string;
    description: string | null;
    contact: string | null;
    website: string | null;
    /** The price per unit. */
    price_estimate: number | null;
    unit: string | null;
    /** The vendor account behind it, or null when the admin added it. */
    owner?: string | null;
    /** Groups the menus of one vendor account. */
    owner_id?: number | null;
    rating: number | null;
    reviews_count: number;
    /** Only sent on a vendor need page: the category fits that need. */
    matches_need?: boolean;
}

export interface VendorReview {
    id: number;
    user: string;
    rating: number;
    comment: string | null;
    created_at: string;
}

export interface UsedVendor {
    /** The menus ordered, when the vendor has an account; a new quote from them stays linked, so it can be reviewed. */
    menu_ids: number[];
    name: string;
    contact: string | null;
    price: number;
    notes: string | null;
    category: string;
    event: string;
    event_date: string;
    /** The vendor account behind it, when the vendor has one. */
    owner?: string | null;
    /** Only sent on a vendor need page: the category fits that need. */
    matches_need?: boolean;
    rating: number | null;
    reviews_count: number;
}
