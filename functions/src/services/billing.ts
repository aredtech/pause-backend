import { google } from 'googleapis';
import * as admin from 'firebase-admin';
import { config } from '../config/env';
import { SubscriptionPlan } from '../types';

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
): Promise<{ isValid: boolean; plan: SubscriptionPlan; expiresAt?: number }> => {
    try {
        const res = await androidPublisher.purchases.subscriptions.get({
            packageName,
            subscriptionId: productId,
            token: purchaseToken,
        });

        const subscription = res.data;

        // Check if valid (not expired, canceled, etc.)
        // PaymentState: 0=pending, 1=received, 2=trial, 3=retry
        // If no expiryTimeMillis, it might be lifetime or error. Assumes auto-renewing subs.

        const now = Date.now();
        const expiresAt = subscription.expiryTimeMillis ? parseInt(subscription.expiryTimeMillis) : 0;

        if (expiresAt > now) {
            // Determine plan based on productId (e.g. "pause.ai.pro", "pause.ai.auto")
            // Startups usually hardcode mapping or store in DB. Here we hardcode for simplicity.
            let plan: SubscriptionPlan = 'BASIC';
            if (productId.includes('pro')) plan = 'PRO';
            else if (productId.includes('auto')) plan = 'AUTO';

            return { isValid: true, plan, expiresAt };
        }

        return { isValid: false, plan: 'BASIC' };

    } catch (error) {
        console.error('Google Play verification failed', error);
        // In production, differentiate between network error vs invalid token
        return { isValid: false, plan: 'BASIC' };
    }
};

export const updateUserSubscription = async (uid: string, plan: SubscriptionPlan, tokenData: any) => {
    const db = admin.firestore();

    await db.collection('users').doc(uid).set({
        plan,
        ai_enabled: plan === 'PRO',
        sms_enabled: plan !== 'BASIC',
        updated_at: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    await db.collection('subscriptions').doc(uid).set({
        ...tokenData,
        lastVerifiedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
};
