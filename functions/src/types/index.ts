export type SubscriptionPlan = 'BASIC' | 'AUTO' | 'PRO';

export interface UserProfile {
    uid: string;
    email?: string;
    plan: SubscriptionPlan;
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
    status: 'active' | 'expired' | 'canceled';
    expiresAt?: FirebaseFirestore.Timestamp;
    lastVerifiedAt: FirebaseFirestore.Timestamp;
}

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
