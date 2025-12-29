import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import express from 'express';
import cors from 'cors';

// Initialize Firebase Admin (MUST be first)
admin.initializeApp();

import { validateFirebaseIdToken, authorizeTier } from './middleware/auth';
import * as billingController from './controllers/billingController';
import * as syncController from './controllers/syncController';
import * as aiController from './controllers/aiController';

const app = express();
app.use(cors({ origin: true }));
app.use(validateFirebaseIdToken);

// --- Routes ---

// Auth
app.get('/auth/me', billingController.getMyPlan);
app.post('/auth/link-device', (req: express.Request, res: express.Response) => {
    // Stub
    res.json({ success: true, message: 'Device linked' });
});

// Billing
app.post('/billing/verifyGooglePlayToken', billingController.verifyPlayToken);
app.get('/billing/my-plan', billingController.getMyPlan);

// Data Sync
app.post('/data/upload', syncController.uploadSnapshot);

// AI (Protected)
app.post('/ai/analyze', authorizeTier('PRO'), aiController.analyzeOnDemand);

// Export Cloud Functions
export const api = functions.https.onRequest(app);
