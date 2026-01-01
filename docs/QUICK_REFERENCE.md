# Quick Reference - Firebase Subscriptions

## 🔑 **How User Gets UID**

**Client (Android App):**
```kotlin
val uid = FirebaseAuth.getInstance().currentUser?.uid
```

**Backend (Automatic):**
- UID is extracted from Firebase ID token
- No need to send separately
- Token verification ensures authenticity

---

## 📅 **Monthly vs Yearly Plans**

### Product IDs in Google Play Console:
- `pause.ai.pro.monthly` - $9.99/month
- `pause.ai.pro.yearly` - $99.99/year
- `pause.ai.auto.monthly` - $4.99/month
- `pause.ai.auto.yearly` - $49.99/year

### Configuration in Code:
```typescript
// functions/src/types/index.ts
export const SUBSCRIPTION_PRODUCTS = {
    'pause.ai.pro.monthly': { plan: 'PRO', period: 'monthly' },
    'pause.ai.pro.yearly': { plan: 'PRO', period: 'yearly' },
    'pause.ai.auto.monthly': { plan: 'AUTO', period: 'monthly' },
    'pause.ai.auto.yearly': { plan: 'AUTO', period: 'yearly' },
};
```

---

## 🔄 **How Recurring Works**

1. **Google Play handles renewal automatically**
2. **You verify subscription status:**
   - Check `expiresAt` timestamp
   - Check `autoRenewing` flag
   - Check `status` (active/expired/canceled)

3. **Subscription States:**
   - `active` - Subscription is valid
   - `canceled` - User canceled, will expire at `expiresAt`
   - `expired` - Subscription has expired

---

## ➕ **How to Add a New Plan**

### Step 1: Add Product in Google Play Console
- Product ID: `pause.ai.premium.monthly`
- Set price and billing period

### Step 2: Update Types
```typescript
export type SubscriptionPlan = 'BASIC' | 'AUTO' | 'PRO' | 'PREMIUM';
```

### Step 3: Add to Configuration
```typescript
'pause.ai.premium.monthly': { 
    plan: 'PREMIUM', 
    period: 'monthly' 
}
```

### Step 4: Update Feature Flags
```typescript
// In updateUserSubscription
ai_enabled: plan === 'PRO' || plan === 'PREMIUM',
```

---

## 📊 **Data Structure**

### User Profile (`users/{uid}`)
```json
{
  "uid": "user123",
  "plan": "PRO",
  "period": "monthly",  // NEW
  "ai_enabled": true,
  "sms_enabled": true
}
```

### Subscription (`subscriptions/{uid}`)
```json
{
  "uid": "user123",
  "productId": "pause.ai.pro.monthly",
  "period": "monthly",  // NEW
  "autoRenewing": true,  // NEW
  "status": "active",    // NEW
  "expiresAt": Timestamp,
  "purchaseToken": "..."
}
```

---

## ✅ **What's Been Updated**

1. ✅ Added `BillingPeriod` type (monthly/yearly)
2. ✅ Added `SUBSCRIPTION_PRODUCTS` configuration mapping
3. ✅ Enhanced `verifyGooglePlayPurchase` to return period, status, autoRenewing
4. ✅ Updated `updateUserSubscription` to store billing period
5. ✅ Improved subscription status checking (active/expired/canceled)

---

## 🚨 **Important Notes**

- Product IDs in Google Play **must match** exactly (case-sensitive)
- Google Play handles automatic renewal - you just verify status
- Always check `expiresAt` before allowing premium features
- `autoRenewing: false` means user canceled (will expire at `expiresAt`)

