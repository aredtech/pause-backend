# Firebase Subscriptions Guide - Complete Setup

This guide explains how Firebase Authentication works, how to set up monthly/yearly plans, how recurring subscriptions work, and how to add new plans.

---

## 🔑 **1. How User Gets Their Profile ID (UID)**

### What is UID?
- **UID** (User ID) is a unique identifier Firebase automatically generates for each user
- It's created when a user signs up via Firebase Authentication
- It's permanent and never changes for that user

### How User Gets UID (Client-Side - Android App)

```kotlin
// In your Android app
FirebaseAuth.getInstance().currentUser?.let { user ->
    val uid = user.uid  // This is the user's unique ID
    val email = user.email
    
    // Send this UID to your backend API
    // The backend extracts it from the Firebase ID token
}
```

### How Backend Gets UID

When user sends a request with `Authorization: Bearer <idToken>`:

```typescript
// In middleware/auth.ts
const decodedToken = await admin.auth().verifyIdToken(idToken);
const uid = decodedToken.uid;  // Extract UID from token
(req as any).user = decodedToken;  // Attach to request
```

**Key Points:**
- UID is **automatically** extracted from the Firebase ID token
- No need to send UID separately - it's in the token
- Token verification ensures UID is authentic

---

## 📅 **2. Monthly vs Yearly Plans Setup**

### Current Implementation Issue
Your current code doesn't distinguish between monthly and yearly subscriptions. It only checks if `productId` contains "pro" or "auto".

### How to Set Up Plans in Google Play Console

1. **Go to Google Play Console** → Your App → Monetize → Products → Subscriptions

2. **Create Subscription Products:**

   **Monthly Plans:**
   - Product ID: `pause.ai.pro.monthly`
   - Price: $9.99/month
   - Billing period: 1 month
   - Auto-renewing: Yes

   - Product ID: `pause.ai.auto.monthly`
   - Price: $4.99/month
   - Billing period: 1 month

   **Yearly Plans:**
   - Product ID: `pause.ai.pro.yearly`
   - Price: $99.99/year (save 17%)
   - Billing period: 1 year
   - Auto-renewing: Yes

   - Product ID: `pause.ai.auto.yearly`
   - Price: $49.99/year

3. **Set Up Base Plans** (Google Play Billing Library 5.0+)
   - Create base plans for each subscription
   - Configure pricing for different regions
   - Set up free trials or introductory pricing

---

## 🔄 **3. How Recurring Subscriptions Work**

### Google Play Handles Recurring Automatically

1. **Initial Purchase:**
   - User buys subscription → Google Play charges them
   - App receives `purchaseToken`
   - Backend verifies and activates subscription

2. **Automatic Renewal:**
   - Google Play automatically charges user every billing period
   - User's subscription stays active
   - **You don't need to do anything** - Google handles it

3. **What You Need to Do:**
   - **Periodically verify** subscription is still valid
   - **Check expiration** before allowing premium features
   - **Handle cancellations** when user cancels

### Subscription States (from Google Play API)

```typescript
// PaymentState values:
// 0 = Payment pending
// 1 = Payment received
// 2 = Free trial
// 3 = Pending deferred upgrade/downgrade

// AutoRenewing: true = subscription will renew
// AutoRenewing: false = user canceled, will expire at expiryTimeMillis
```

### Current Code Limitation

Your current code only checks `expiresAt > now`, but doesn't handle:
- Cancelled subscriptions (autoRenewing = false)
- Payment failures
- Subscription status changes

---

## 🛠️ **4. How to Add Plans - Complete Implementation**

Let me show you how to properly implement monthly/yearly plans and recurring verification:

### Step 1: Update Types to Support Monthly/Yearly

```typescript
// functions/src/types/index.ts

export type SubscriptionPlan = 'BASIC' | 'AUTO' | 'PRO';
export type BillingPeriod = 'monthly' | 'yearly';

export interface SubscriptionProduct {
  productId: string;
  plan: SubscriptionPlan;
  period: BillingPeriod;
  price: number;
  currency: string;
}

// Product ID mapping configuration
export const SUBSCRIPTION_PRODUCTS: Record<string, SubscriptionProduct> = {
  // Monthly plans
  'pause.ai.pro.monthly': {
    productId: 'pause.ai.pro.monthly',
    plan: 'PRO',
    period: 'monthly',
    price: 9.99,
    currency: 'USD'
  },
  'pause.ai.auto.monthly': {
    productId: 'pause.ai.auto.monthly',
    plan: 'AUTO',
    period: 'monthly',
    price: 4.99,
    currency: 'USD'
  },
  // Yearly plans
  'pause.ai.pro.yearly': {
    productId: 'pause.ai.pro.yearly',
    plan: 'PRO',
    period: 'yearly',
    price: 99.99,
    currency: 'USD'
  },
  'pause.ai.auto.yearly': {
    productId: 'pause.ai.auto.yearly',
    plan: 'AUTO',
    period: 'yearly',
    price: 49.99,
    currency: 'USD'
  }
};
```

### Step 2: Enhanced Billing Service

```typescript
// functions/src/services/billing.ts

import { google } from 'googleapis';
import * as admin from 'firebase-admin';
import { config } from '../config/env';
import { SubscriptionPlan, SUBSCRIPTION_PRODUCTS } from '../types';

// ... existing androidPublisher setup ...

export const verifyGooglePlayPurchase = async (
    uid: string,
    packageName: string,
    productId: string,
    purchaseToken: string
): Promise<{ 
    isValid: boolean; 
    plan: SubscriptionPlan; 
    period: 'monthly' | 'yearly';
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
        const now = Date.now();
        const expiresAt = subscription.expiryTimeMillis 
            ? parseInt(subscription.expiryTimeMillis) 
            : 0;
        
        // Check if product exists in our configuration
        const productConfig = SUBSCRIPTION_PRODUCTS[productId];
        if (!productConfig) {
            console.warn(`Unknown productId: ${productId}`);
            return { 
                isValid: false, 
                plan: 'BASIC', 
                period: 'monthly',
                autoRenewing: false,
                status: 'expired'
            };
        }

        // Check subscription status
        const isExpired = expiresAt <= now;
        const autoRenewing = subscription.autoRenewing === true;
        const paymentState = subscription.paymentState || 0;

        // Determine status
        let status: 'active' | 'expired' | 'canceled' = 'active';
        if (isExpired) {
            status = 'expired';
        } else if (!autoRenewing) {
            status = 'canceled'; // User canceled, will expire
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
    period: 'monthly' | 'yearly',
    tokenData: any
) => {
    const db = admin.firestore();

    // Update user profile
    await db.collection('users').doc(uid).set({
        plan,
        period,  // NEW: Store billing period
        ai_enabled: plan === 'PRO',
        sms_enabled: plan !== 'BASIC',
        updated_at: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    // Update subscription details
    await db.collection('subscriptions').doc(uid).set({
        ...tokenData,
        period,  // NEW: Store billing period
        lastVerifiedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
};
```

### Step 3: Periodic Subscription Verification

Create a scheduled function to verify subscriptions:

```typescript
// functions/src/index.ts (add this)

import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { verifyGooglePlayPurchase } from './services/billing';

// Run daily at 2 AM to check expired subscriptions
export const verifySubscriptions = functions.pubsub
    .schedule('0 2 * * *')  // Cron: Every day at 2 AM
    .timeZone('UTC')
    .onRun(async (context) => {
        const db = admin.firestore();
        const subscriptions = await db.collection('subscriptions')
            .where('status', '==', 'active')
            .get();

        for (const doc of subscriptions.docs) {
            const sub = doc.data();
            const uid = doc.id;

            // Re-verify subscription
            const result = await verifyGooglePlayPurchase(
                uid,
                sub.packageName,
                sub.productId,
                sub.purchaseToken
            );

            // Update status if changed
            if (!result.isValid || result.status === 'expired') {
                await db.collection('users').doc(uid).update({
                    plan: 'BASIC',
                    ai_enabled: false,
                    sms_enabled: false
                });

                await db.collection('subscriptions').doc(uid).update({
                    status: result.status,
                    lastVerifiedAt: admin.firestore.FieldValue.serverTimestamp()
                });
            }
        }

        return null;
    });
```

---

## 📋 **5. Complete Setup Checklist**

### Google Play Console Setup:
- [ ] Create subscription products (monthly/yearly)
- [ ] Set up base plans
- [ ] Configure pricing for all regions
- [ ] Set up free trials (optional)
- [ ] Create service account for API access
- [ ] Grant service account access in Play Console

### Backend Code Setup:
- [ ] Update types to include billing period
- [ ] Create product configuration mapping
- [ ] Update billing service to handle monthly/yearly
- [ ] Add subscription status checking
- [ ] Create scheduled function for periodic verification
- [ ] Update user profile to store billing period

### Testing:
- [ ] Test monthly subscription purchase
- [ ] Test yearly subscription purchase
- [ ] Test subscription cancellation
- [ ] Test subscription expiration
- [ ] Test renewal verification

---

## 🔍 **6. How to Add a New Plan**

### Example: Adding "PREMIUM" Plan

1. **Add to Types:**
```typescript
export type SubscriptionPlan = 'BASIC' | 'AUTO' | 'PRO' | 'PREMIUM';
```

2. **Add Product Configuration:**
```typescript
'pause.ai.premium.monthly': {
    productId: 'pause.ai.premium.monthly',
    plan: 'PREMIUM',
    period: 'monthly',
    price: 19.99,
    currency: 'USD'
}
```

3. **Update Feature Flags:**
```typescript
// In updateUserSubscription
ai_enabled: plan === 'PRO' || plan === 'PREMIUM',
sms_enabled: plan !== 'BASIC',
// Add premium features
premium_feature_enabled: plan === 'PREMIUM'
```

4. **Create Product in Google Play Console:**
   - Product ID: `pause.ai.premium.monthly`
   - Set price and billing period
   - Configure base plans

5. **Update Authorization:**
```typescript
// In middleware/auth.ts
const tiers: SubscriptionPlan[] = ['BASIC', 'AUTO', 'PRO', 'PREMIUM'];
```

---

## 🚨 **Important Notes**

1. **Product IDs Must Match:**
   - Product ID in Google Play Console must exactly match `productId` in your code
   - Case-sensitive!

2. **Subscription Renewal:**
   - Google Play handles automatic renewal
   - You only need to verify subscription is still valid
   - Check `autoRenewing` flag to know if user canceled

3. **Expiration Handling:**
   - Always check `expiresAt` before allowing premium features
   - User's subscription might expire between verifications
   - Consider checking on each API call for critical features

4. **Testing:**
   - Use Google Play test accounts for testing
   - Test with real subscriptions in sandbox mode first
   - Monitor subscription status in Play Console

---

## 📚 **Next Steps**

1. Update your `billing.ts` with the enhanced code above
2. Add product configuration mapping
3. Set up scheduled function for verification
4. Test with Google Play sandbox subscriptions
5. Monitor subscription status in production

