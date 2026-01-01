import { Request, Response } from 'express';
import { verifyGooglePlayPurchase, updateUserSubscription } from '../services/billing';
import * as admin from 'firebase-admin';

export const verifyPlayToken = async (req: Request, res: Response) => {
    const { uid, purchaseToken, productId, packageName } = req.body;

    // Security: Ensure the UID in body matches the authenticated user
    const callerUid = (req as any).user.uid;
    if (uid !== callerUid) {
        res.status(403).send('Forbidden: UID mismatch');
        return;
    }

    if (!purchaseToken || !productId || !packageName) {
        res.status(400).send('Missing purchase details');
        return;
    }

    const result = await verifyGooglePlayPurchase(uid, packageName, productId, purchaseToken);

    if (result.isValid) {
        await updateUserSubscription(uid, result.plan, result.period, {
            purchaseToken, 
            productId, 
            packageName, 
            expiresAt: admin.firestore.Timestamp.fromMillis(result.expiresAt || 0),
            autoRenewing: result.autoRenewing,
            status: result.status
        });
        res.json({ 
            success: true, 
            plan: result.plan,
            period: result.period,
            autoRenewing: result.autoRenewing,
            expiresAt: result.expiresAt
        });
    } else {
        res.status(400).json({ 
            success: false, 
            error: 'Invalid or expired token',
            status: result.status
        });
    }
};

export const getMyPlan = async (req: Request, res: Response) => {
    const uid = (req as any).user.uid;
    const userDoc = await admin.firestore().collection('users').doc(uid).get();

    if (!userDoc.exists) {
        res.json({ plan: 'BASIC', canAuto: false, canAI: false });
        return;
    }

    const data = userDoc.data();
    res.json({
        plan: data?.plan || 'BASIC',
        canAuto: data?.sms_enabled || false,
        canAI: data?.ai_enabled || false
    });
};
