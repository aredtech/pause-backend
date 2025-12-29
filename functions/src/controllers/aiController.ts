import { Request, Response } from 'express';
import { analyzeSpending } from '../services/aiEngine';

// AI Controller
export const analyzeOnDemand = async (req: Request, res: Response) => {
    const uid = (req as any).user.uid;
    const snapshotData = req.body.data; // Assumes client sends data for analysis or we fetch from recent storage

    if (!snapshotData) {
        res.status(400).send('No data provided');
        return;
    }

    try {
        const result = await analyzeSpending(uid, snapshotData);
        res.json(result);
    } catch (error) {
        console.error('AI Analysis failed:', error);
        res.status(500).send('Analysis failed');
    }
};


