import { google } from 'googleapis';
import * as admin from 'firebase-admin';
import { config } from '../config/env';
import { SubscriptionPlan, BillingPeriod, SUBSCRIPTION_PRODUCTS } from '../types';

// Initialize Google Play Developer API
const androidPublisher = google.androidpublisher({
    version: 'v3',
    auth: new google.auth.GoogleAuth({
        credentials: {
            client_email: config.googlePlay.serviceAccountEmail,
            private_key: config.googlePlay.privateKey,
        },
        scopes: ['https://www.googleapis.com/auth/androidpublisher'],
    }),
});

export const verifyGooglePlayPurchase = async (
    uid: string,
    packageName: string,
    productId: string,
    purchaseToken: string
): Promise<{ 
    isValid: boolean; 
    plan: SubscriptionPlan; 
    period: BillingPeriod;
    expiresAt?: number;
    autoRenewing: boolean;
    status: 'active' | 'expired' | 'canceled';
}> => {
    try {
        const res = await androidPublisher.purchases.subscriptions.get({
            packageName,
            subscriptionId: productId,
            token: purchaseToken,
        });

        const subscription = res.data;

        // Check if product exists in our configuration
        const productConfig = SUBSCRIPTION_PRODUCTS[productId];
        if (!productConfig) {
            console.warn(`Unknown productId: ${productId}. Using fallback detection.`);
            // Fallback: Try to detect from productId string
            let plan: SubscriptionPlan = 'BASIC';
            let period: BillingPeriod = 'monthly';
            if (productId.includes('pro')) plan = 'PRO';
            else if (productId.includes('auto')) plan = 'AUTO';
            if (productId.includes('yearly')) period = 'yearly';
            
            return {
                isValid: false,
                plan,
                period,
                autoRenewing: false,
                status: 'expired'
            };
        }

        // Check subscription validity
        // PaymentState: 0=pending, 1=received, 2=trial, 3=retry
        const now = Date.now();
        const expiresAt = subscription.expiryTimeMillis 
            ? parseInt(subscription.expiryTimeMillis) 
            : 0;
        const autoRenewing = subscription.autoRenewing === true;
        const paymentState = subscription.paymentState || 0;

        // Determine status
        const isExpired = expiresAt <= now;
        let status: 'active' | 'expired' | 'canceled' = 'active';
        if (isExpired) {
            status = 'expired';
        } else if (!autoRenewing) {
            status = 'canceled'; // User canceled, will expire at expiryTimeMillis
        }

        // Subscription is valid if:
        // 1. Not expired yet
        // 2. Payment received (state 1) or in trial (state 2)
        const isValid = !isExpired && (paymentState === 1 || paymentState === 2);

        return {
            isValid,
            plan: productConfig.plan,
            period: productConfig.period,
            expiresAt,
            autoRenewing,
            status
        };

    } catch (error) {
        console.error('Google Play verification failed', error);
        // In production, differentiate between network error vs invalid token
        return { 
            isValid: false, 
            plan: 'BASIC',
            period: 'monthly',
            autoRenewing: false,
            status: 'expired'
        };
    }
};

export const updateUserSubscription = async (
    uid: string, 
    plan: SubscriptionPlan,
    period: BillingPeriod,
    tokenData: any
) => {
    const db = admin.firestore();

    // Update user profile
    await db.collection('users').doc(uid).set({
        plan,
        period, // Store billing period (monthly/yearly)
        ai_enabled: plan === 'PRO',
        sms_enabled: plan !== 'BASIC',
        updated_at: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    // Update subscription details
    await db.collection('subscriptions').doc(uid).set({
        ...tokenData,
        period, // Store billing period
        lastVerifiedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
};
