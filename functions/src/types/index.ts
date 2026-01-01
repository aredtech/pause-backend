export type SubscriptionPlan = 'BASIC' | 'AUTO' | 'PRO';
export type BillingPeriod = 'monthly' | 'yearly';

export interface UserProfile {
    uid: string;
    email?: string;
    plan: SubscriptionPlan;
    period?: BillingPeriod; // NEW: Monthly or yearly billing
    sms_enabled: boolean;
    ai_enabled: boolean;
    device_last_sync?: FirebaseFirestore.Timestamp;
    created_at: FirebaseFirestore.Timestamp;
    updated_at: FirebaseFirestore.Timestamp;
}

export interface SubscriptionDetails {
    uid: string;
    purchaseToken: string;
    packageName: string;
    productId: string;
    period?: BillingPeriod; // NEW: Monthly or yearly billing
    status: 'active' | 'expired' | 'canceled';
    autoRenewing?: boolean; // NEW: Whether subscription auto-renews
    expiresAt?: FirebaseFirestore.Timestamp;
    lastVerifiedAt: FirebaseFirestore.Timestamp;
}

// Product ID to Plan mapping configuration
// Add your Google Play product IDs here
export const SUBSCRIPTION_PRODUCTS: Record<string, { plan: SubscriptionPlan; period: BillingPeriod }> = {
    // Monthly plans
    'pause.ai.pro.monthly': { plan: 'PRO', period: 'monthly' },
    'pause.ai.auto.monthly': { plan: 'AUTO', period: 'monthly' },
    // Yearly plans
    'pause.ai.pro.yearly': { plan: 'PRO', period: 'yearly' },
    'pause.ai.auto.yearly': { plan: 'AUTO', period: 'yearly' },
    // Legacy product IDs (backward compatibility)
    'pause.ai.pro': { plan: 'PRO', period: 'monthly' },
    'pause.ai.auto': { plan: 'AUTO', period: 'monthly' },
};

export interface AnalysisResult {
    uid: string;
    timestamp: FirebaseFirestore.Timestamp;
    insights: string[];
    forecast: {
        daysLeft: number;
        endOfMonthBalance: number;
    };
    risk: string[];
    nudge: string;
}

export interface DeviceSnapshot {
    uid: string;
    timestamp: string; // ISO string from device
    encryptedData: string; // Base64 encrypted blob
    metadata: {
        recordCount: number;
        dataType: 'expenses' | 'budget' | 'full';
    };
}
