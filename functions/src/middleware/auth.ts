import { Request, Response, NextFunction } from 'express';
import * as admin from 'firebase-admin';
import { SubscriptionPlan, UserProfile } from '../types';

// Admin SDK must be initialized in index.ts before this is used
export const validateFirebaseIdToken = async (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(403).send('Unauthorized');
        return;
    }

    const idToken = authHeader.split('Bearer ')[1];
    try {
        const decodedToken = await admin.auth().verifyIdToken(idToken);
        (req as any).user = decodedToken;
        next();
    } catch (error) {
        console.error('Error verifying Firebase ID token:', error);
        res.status(403).send('Unauthorized');
        return;
    }
};

/**
 * Middleware to enforce subscription tier.
 * Usage: authorizeTier('PRO')
 */
export const authorizeTier = (requiredTier: SubscriptionPlan) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        const uid = (req as any).user.uid;

        try {
            const userDoc = await admin.firestore().collection('users').doc(uid).get();
            if (!userDoc.exists) {
                res.status(403).send('User profile not found');
                return;
            }

            const userData = userDoc.data() as UserProfile;
            const currentPlan = userData.plan || 'BASIC';

            // Simple hierarchy check
            const tiers: SubscriptionPlan[] = ['BASIC', 'AUTO', 'PRO'];
            const currentLevel = tiers.indexOf(currentPlan);
            const requiredLevel = tiers.indexOf(requiredTier);

            if (currentLevel < requiredLevel) {
                res.status(403).send({ error: 'Upgrade required', required: requiredTier, current: currentPlan });
                return;
            }

            next();
        } catch (error) {
            console.error('Error authorizing tier:', error);
            res.status(500).send('Internal Server Error');
            return;
        }
    };
};
