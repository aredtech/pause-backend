import { Request, Response } from 'express';
import * as admin from 'firebase-admin';

export const uploadSnapshot = async (req: Request, res: Response) => {
    const uid = (req as any).user.uid;
    const { encryptedData, metadata } = req.body; // Expects DeviceSnapshot shape

    if (!encryptedData) {
        res.status(400).send('No payload');
        return;
    }

    try {
        // Store metadata in Firestore
        await admin.firestore().collection('users').doc(uid).update({
            device_last_sync: admin.firestore.FieldValue.serverTimestamp(),
            'last_snapshot_metadata': metadata
        });

        // In a real app, we might store the big blob in Cloud Storage:
        // const bucket = admin.storage().bucket();
        // await bucket.file(`users/${uid}/latest_snapshot.enc`).save(Buffer.from(encryptedData, 'base64'));

        res.json({ success: true, syncedAt: Date.now() });

    } catch (error) {
        console.error('Sync failed:', error);
        res.status(500).send('Sync failed');
    }
};
