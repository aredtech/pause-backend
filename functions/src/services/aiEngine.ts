import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config/env';
import { AnalysisResult } from '../types';
import * as admin from 'firebase-admin';

// Initialize Gemini
const genAI = new GoogleGenerativeAI(config.gemini.apiKey);
const model = genAI.getGenerativeModel({ model: "gemini-pro" });

const SYSTEM_PROMPT = `
You are a financial coach for "Pause AI".
Analyze the provided JSON summary of user expenses.
Output MUST be valid JSON with this structure:
{
  "insights": ["string1", "string2", "string3"],
  "prediction": { "daysLeft": number, "endOfMonthBalance": number },
  "risk": ["risk1", "risk2"],
  "nudge": "short friendly advice string"
}
Keep insights actionable. Nudges should be friendly but firm.
`;

export const analyzeSpending = async (uid: string, snapshotData: any): Promise<AnalysisResult> => {
    // 1. Pre-process/Normalize data (omitted for brevity, assume snapshotData is clean)

    // 2. Call Gemini
    const prompt = `${SYSTEM_PROMPT}\n\nUser Data: ${JSON.stringify(snapshotData)}`;

    try {
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        // Gemini may wrap JSON in markdown blocks like ```json ... ```
        const jsonString = text.replace(/```json\n|```/g, '').trim();
        const parsed = JSON.parse(jsonString);

        // 3. Construct Result
        const analysisResult: AnalysisResult = {
            uid,
            timestamp: admin.firestore.Timestamp.now(),
            insights: parsed.insights || [],
            forecast: parsed.prediction || { daysLeft: 0, endOfMonthBalance: 0 },
            risk: parsed.risk || [],
            nudge: parsed.nudge || "Keep tracking your expenses!",
        };

        // 4. Save to Firestore
        await admin.firestore()
            .collection('analysis_results')
            .doc(uid)
            .collection('snapshots')
            .add(analysisResult);

        return analysisResult;

    } catch (error) {
        console.error('Gemini Analysis failed:', error);
        throw new Error('AI analysis failed');
    }
};
