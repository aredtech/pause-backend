# Pause AI Backend Handbook

This document serves as the complete backend specification and setup guide. It corresponds to the "One Structured Answer" requested.

---

## SECTION 1 – High-level Architecture Diagram

```mermaid
graph TD
    Client[Android App] -->|HTTPS + IAP Token| API[Firebase Cloud Functions]
    Client -->|HTTPS + Encrypted Data| API
    
    subgraph Backend
        API --> Auth[Firebase Auth]
        API --> Billing[Google Play API]
        API --> DB[Firestore]
        API --> AI[Google Gemini]
    end
    
    Billing -->|Verify| DB
    AI -->|Insights| DB
```

---

## SECTION 2 – Folder + File Structure

Your project has been initialized with this structure:

```
/functions
  /src
    /config/env.ts          # Environment variables
    /controllers
      /billingController.ts # Plan verification Logic
      /syncController.ts    # Data upload endpoints
      /aiController.ts      # On-demand AI endpoints
    /middleware
      /auth.ts              # Firebase Auth + Tier gating
    /services
      /billing.ts           # Google Play API integration
      /aiEngine.ts          # OpenAI prompt & processing

    /types
      /index.ts             # Shared interfaces
    index.ts                # Entry point
  package.json
  tsconfig.json
```

---

## SECTION 3 – Firebase Project Setup Commands

Run these commands to initialize the environment:

```bash
# 1. Install Firebase CLI
npm install -g firebase-tools

# 2. Login
firebase login

# 3. Initialize Project (Select: Functions, Firestore, Emulators)
firebase init

# 4. Install Dependencies
cd functions
npm install
```

---

## SECTION 3.5 – Firestore Database Setup

I have created `firestore.rules` and `firestore.indexes.json` for you.

1. **Enable Firestore (One-time setup)**: 
   - Go to Firebase Console -> Build -> Firestore Database.
   - Click **Create Database**.
   - Select **Production Mode**.
   - Select a location (e.g., `us-central1` to match Cloud Functions).
   - *Note: You do NOT need to create collections (tables) manually. The app creates them automatically.*
2. **Deploy Rules**:
   ```bash
   firebase deploy --only firestore:rules
   ```
3. **Deploy Indexes**:
   ```bash
   firebase deploy --only firestore:indexes
   ```

**Security Rules Summary**:
- `users`: Read/Write owner only.
- `subscriptions`: Read owner, Write ADMIN only.
- `analysis_results`: Read owner, Write ADMIN only.

---

## SECTION 4 – Environment Variables

Create a `.env` file in `/functions/` (or use `firebase functions:config:set` for production):

```ini
GEMINI_API_KEY=AIzaSy...
GOOGLE_PLAY_SERVICE_ACCOUNT_EMAIL=firebase-adminsdk-xxx@project.iam.gserviceaccount.com
GOOGLE_PLAY_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."

### How to specific values:

1.  **GEMINI_API_KEY**:
    *   Go to [Google AI Studio](https://aistudio.google.com/app/apikey).
    *   Click "Create API Key" (select your Firebase project if available, or a new project).

2.  **GOOGLE_PLAY_SERVICE_ACCOUNT_EMAIL**:
    *   Go to **Google Play Console** -> Setup -> API Access.
    *   Click "Create new service account" -> Navigate to Google Cloud Console.
    *   Create a reusable Service Account (Role: "Service Account User").
    *   Copy the email address (e.g., `api-access@your-project.iam.gserviceaccount.com`).

3.  **GOOGLE_PLAY_PRIVATE_KEY**:
    *   In the Google Cloud Console (for the service account above), go to the **Keys** tab.
    *   Click "Add Key" -> "Create new key" -> JSON.
    *   Open the downloaded JSON file. Copy the value of `private_key`.
    *   **Important**: When pasting into `.env`, typically keep it as a single line with `\n` characters if your parser expects that, or wrap it in quotes.

4.  **ENCRYPTION_KEY**:
    *   Run this in your terminal to generate a secure random key:
        ```bash
        openssl rand -hex 32
        ```

---

## SECTION 5 – API Contract (OpenAPI Summary)

| Method | Endpoint | Description | Auth Required |
|ws|ws|ws|ws|
| **POST** | `/auth/link-device` | Associate device ID | Yes (Bearer) |
| **GET** | `/auth/me` | Get current plan & permissions | Yes (Bearer) |
| **POST** | `/billing/verifyGooglePlayToken` | Validate IAP & upgrade plan | Yes (Bearer) |
| **GET** | `/billing/my-plan` | Check current tier | Yes (Bearer) |
| **POST** | `/data/upload` | Upload encrypted device snapshot | Yes (Bearer) |
| **POST** | `/ai/analyze` | Trigger AI insight (PRO only) | Yes (Bearer + PRO) |

---

## SECTION 6 – Cloud Functions Code

The core logic is implemented in `functions/src/index.ts`. It initializes the Express app and applies the `validateFirebaseIdToken` middleware globally.

Key snippet (Middleware):
```typescript
export const authorizeTier = (requiredTier: SubscriptionPlan) => {
  return async (req, res, next) => {
    // Checks if user.plan >= requiredTier 
    // BASIC < AUTO < PRO
  };
};
```

---

## SECTION 7 – Google Play Billing Verification

Located in `functions/src/services/billing.ts`.
- Uses `googleapis` to call `androidpublisher.purchases.subscriptions.get`.
- Maps `productId` (e.g., `pause.ai.pro`) to internal plans (`PRO`).
- Returns expiration time to validity checks.

---

## SECTION 8 – Firestore Subscription Update Flow

When `/billing/verifyGooglePlayToken` is called:
1. Verify token with Google.
2. If valid, update `users/{uid}`:
   ```json
   {
     "plan": "PRO",
     "ai_enabled": true,
     "sms_enabled": true
   }
   ```
3. Save full token details to `subscriptions/{uid}` for future re-verification.

---

## SECTION 9 – AI Prompt Templates

Located in `functions/src/services/aiEngine.ts`.

**System Prompt (Gemini Pro):**
> "You are a financial coach for Pause AI. Analyze the provided JSON summary. Output valid JSON with keys: insights, prediction, risk, nudge."

**Input:** JSON summary of spending.
**Output:** Structured advice + calculated forecast.

---

---

## SECTION 10 – Deployment

```bash
# Deploy all functions
firebase deploy --only functions

# Deploy specific function
firebase deploy --only functions:api
```

---

## SECTION 11 – Local Testing & Emulator

1. **Start Emulators:**
   ```bash
   npm run serve
   ```
   (This runs `npm run build && firebase emulators:start`)

2. **Test Endpoints:**
   ```bash
   # Test Auth (Fail)
   curl -X GET http://localhost:5001/[project]/us-central1/api/auth/me

   # Test Auth (Success - use a real ID token from client or emulator UI)
   curl -H "Authorization: Bearer [TOKEN]" http://localhost:5001/[project]/us-central1/api/auth/me
   ```

---

## SECTION 12 – Postman Collection

I have generated a Postman collection to help you test the API.
1. File: `pause_api_collection.json` (in root directory)
2. Import this file into Postman.
3. **Variables**:
   - `baseUrl`: Default is localhost. Update to your Cloud URL after deploy.
   - `authToken`: Paste a valid Firebase ID Token here (Authorization header is set automatically).
   
---

## SECTION 13 – Scaling & Cost Optimization

1. **Memory:** Set `analyzeOnDemand` to 1GB or 2GB RAM as parsing large JSON is memory intensive.
2. **Firestore Reads:** The data model relies on Metadata (`users`) + Subcollections (`analysis_results`). This is scalable. Data upload stores metadata only; blobs should go to Google Cloud Storage (cheaper than Firestore for large JSONs).
3. **Cold Starts:** Keep `index.ts` lightweight. Use dynamic imports if necessary (though current setup is efficient).
