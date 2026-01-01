# Pause AI - Complete User Flow

This document outlines the entire user journey from signup to using all features of the Pause AI app.

---

## 📱 **User Journey Overview**

```
Sign Up → Authenticate → Check Plan → (Optional) Upgrade → Sync Data → Get AI Insights
```

---

## 🔄 **Complete User Flow**

### **Phase 1: Authentication & Onboarding**

#### 1.1 User Sign Up (Client-Side)
- User installs Android app
- User signs up using Firebase Authentication (email/password)
- Firebase creates user account and returns `uid` and `idToken`

#### 1.2 Initial Authentication
- App stores Firebase `idToken` locally
- All API requests include: `Authorization: Bearer <idToken>`
- Backend validates token via `validateFirebaseIdToken` middleware

#### 1.3 Check Current Plan
**Endpoint:** `GET /auth/me` or `GET /billing/my-plan`

**Flow:**
```
Client → API (with Bearer token)
  ↓
Backend verifies token
  ↓
Checks Firestore: users/{uid}
  ↓
Returns: { plan: "BASIC", canAuto: false, canAI: false }
```

**Default State:**
- New users start with `BASIC` plan
- `ai_enabled: false`
- `sms_enabled: false`

---

### **Phase 2: Subscription & Billing (Optional Upgrade)**

#### 2.1 User Purchases Subscription (In-App Purchase)
- User taps "Upgrade to PRO" in Android app
- Google Play Billing handles purchase
- App receives `purchaseToken` and `productId` from Google Play

#### 2.2 Verify Purchase & Upgrade Plan
**Endpoint:** `POST /billing/verifyGooglePlayToken`

**Request:**
```json
{
  "uid": "user-uid-from-token",
  "purchaseToken": "token-from-google-play",
  "productId": "pause.ai.pro",  // or "pause.ai.auto"
  "packageName": "com.novatra.pause"
}
```

**Backend Flow:**
```
1. Verify UID matches authenticated user
2. Call Google Play API to verify purchase
3. Check subscription validity and expiration
4. Map productId to plan:
   - "pause.ai.pro" → PRO plan
   - "pause.ai.auto" → AUTO plan
5. Update Firestore:
   - users/{uid}: { plan, ai_enabled, sms_enabled }
   - subscriptions/{uid}: { purchaseToken, expiresAt, ... }
6. Return: { success: true, plan: "PRO" }
```

**Plan Features:**
- **BASIC**: No AI, No SMS
- **AUTO**: SMS enabled, No AI
- **PRO**: SMS enabled, AI enabled

---

### **Phase 3: Data Synchronization**

#### 3.1 User Collects Financial Data (Client-Side)
- Android app collects SMS/transaction data
- App encrypts data using `ENCRYPTION_KEY`
- App creates snapshot with metadata

#### 3.2 Upload Encrypted Snapshot
**Endpoint:** `POST /data/upload`

**Request:**
```json
{
  "encryptedData": "BASE64_ENCRYPTED_STRING",
  "metadata": {
    "recordCount": 50,
    "dataType": "expenses"  // or "budget" or "full"
  }
}
```

**Backend Flow:**
```
1. Verify authentication
2. Update Firestore: users/{uid}
   - device_last_sync: serverTimestamp()
   - last_snapshot_metadata: { recordCount, dataType }
3. (Future: Store encrypted blob in Cloud Storage)
4. Return: { success: true, syncedAt: timestamp }
```

**Note:** Currently stores metadata only. Full encrypted data would be stored in Cloud Storage for cost efficiency.

---

### **Phase 4: AI Analysis (PRO Users Only)**

#### 4.1 User Requests AI Analysis
**Endpoint:** `POST /ai/analyze` (Requires PRO plan)

**Request:**
```json
{
  "data": {
    "summary": "User spent $50 on food, $20 on transport, ..."
  }
}
```

**Backend Flow:**
```
1. Verify authentication
2. Check subscription tier (authorizeTier('PRO'))
   - If not PRO: Return 403 "Upgrade required"
3. Call Google Gemini AI:
   - System prompt: Financial coach instructions
   - User data: Spending summary
   - Parse JSON response
4. Save to Firestore:
   - analysis_results/{uid}/snapshots/{docId}
5. Return analysis result
```

**AI Response Structure:**
```json
{
  "insights": [
    "You're spending 40% more on dining this month",
    "Transport costs are below average"
  ],
  "forecast": {
    "daysLeft": 15,
    "endOfMonthBalance": 1200
  },
  "risk": [
    "Low emergency fund",
    "High credit card usage"
  ],
  "nudge": "Consider setting a weekly dining budget of $100"
}
```

---

## 🗄️ **Firestore Data Structure**

### Collections:

#### `users/{uid}`
```json
{
  "uid": "user123",
  "email": "user@example.com",
  "plan": "PRO",  // BASIC | AUTO | PRO
  "ai_enabled": true,
  "sms_enabled": true,
  "device_last_sync": Timestamp,
  "last_snapshot_metadata": {
    "recordCount": 50,
    "dataType": "expenses"
  },
  "created_at": Timestamp,
  "updated_at": Timestamp
}
```

#### `subscriptions/{uid}`
```json
{
  "uid": "user123",
  "purchaseToken": "google-play-token",
  "packageName": "com.novatra.pause",
  "productId": "pause.ai.pro",
  "status": "active",
  "expiresAt": Timestamp,
  "lastVerifiedAt": Timestamp
}
```

#### `analysis_results/{uid}/snapshots/{docId}`
```json
{
  "uid": "user123",
  "timestamp": Timestamp,
  "insights": ["insight1", "insight2"],
  "forecast": {
    "daysLeft": 15,
    "endOfMonthBalance": 1200
  },
  "risk": ["risk1", "risk2"],
  "nudge": "Friendly advice string"
}
```

---

## 🔐 **Security & Authorization Flow**

### Authentication Middleware
- **All endpoints** require `Authorization: Bearer <idToken>`
- Token verified via Firebase Admin SDK
- User `uid` extracted and attached to request

### Tier-Based Authorization
- **BASIC**: Can sync data, cannot use AI
- **AUTO**: Can sync data, SMS features enabled, cannot use AI
- **PRO**: Full access including AI analysis

### Authorization Check
```typescript
// Example: AI endpoint
app.post('/ai/analyze', authorizeTier('PRO'), aiController.analyzeOnDemand);
```

---

## 📊 **Typical User Session Flow**

### Scenario 1: New User (Free Tier)
```
1. Sign up → Get BASIC plan
2. Grant SMS permissions → App collects data
3. Sync data → POST /data/upload
4. Try AI analysis → GET 403 "Upgrade required"
5. See upgrade prompt in app
```

### Scenario 2: Upgraded User (PRO)
```
1. Sign up → Get BASIC plan
2. Purchase PRO subscription → POST /billing/verifyGooglePlayToken
3. Plan updated → ai_enabled: true
4. Sync data → POST /data/upload
5. Request AI analysis → POST /ai/analyze
6. Receive insights → Display in app
```

### Scenario 3: Returning User
```
1. Sign in → Get stored idToken
2. Check plan → GET /billing/my-plan
3. Sync latest data → POST /data/upload
4. (If PRO) Get latest insights → POST /ai/analyze
```

---

## 🔄 **API Endpoint Summary**

| Endpoint | Method | Auth | Tier | Purpose |
|----------|--------|------|------|---------|
| `/auth/me` | GET | ✅ | Any | Get current plan & permissions |
| `/auth/link-device` | POST | ✅ | Any | Link device (stub) |
| `/billing/verifyGooglePlayToken` | POST | ✅ | Any | Verify IAP & upgrade plan |
| `/billing/my-plan` | GET | ✅ | Any | Check subscription status |
| `/data/upload` | POST | ✅ | Any | Upload encrypted financial data |
| `/ai/analyze` | POST | ✅ | PRO | Get AI-powered insights |

---

## 🎯 **Key Design Decisions**

1. **Encryption**: All financial data encrypted client-side before upload
2. **Metadata Only**: Firestore stores metadata; large blobs go to Cloud Storage (future)
3. **Tier Gating**: AI features require PRO subscription
4. **Google Play Integration**: Subscription verification via Google Play API
5. **AI Analysis**: On-demand analysis using Google Gemini Pro
6. **Security**: All endpoints require Firebase Auth, tier checks for premium features

---

## 🚀 **Future Enhancements (Not Yet Implemented)**

- Automatic periodic AI analysis (scheduled functions)
- Cloud Storage integration for large encrypted blobs
- SMS-based notifications for AUTO/PRO users
- Subscription renewal verification (background job)
- Historical analysis trends
- Budget recommendations

