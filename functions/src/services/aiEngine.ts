import OpenAI from 'openai';
import { config } from '../config/env';
import { AnalysisResult } from '../types';
import * as admin from 'firebase-admin';

const openai = new OpenAI({
    apiKey: config.openai.apiKey,
});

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

    // 2. Call LLM
    const completion = await openai.chat.completions.create({
        messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: JSON.stringify(snapshotData) }
        ],
        model: "gpt-4-turbo-preview",
        response_format: { type: "json_object" },
    });

    const content = completion.choices[0].message.content;
    if (!content) throw new Error('AI returned empty response');

    const parsed = JSON.parse(content);

    // 3. Construct Result
    const result: AnalysisResult = {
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
        .add(result);

    return result;
};
