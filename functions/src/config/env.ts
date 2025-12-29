import * as dotenv from 'dotenv';
dotenv.config();

export const config = {
    openai: {
        apiKey: process.env.OPENAI_API_KEY || '',
    },
    googlePlay: {
        serviceAccountEmail: process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_EMAIL || '',
        privateKey: process.env.GOOGLE_PLAY_PRIVATE_KEY?.replace(/\\n/g, '\n') || '',
    },
    encryption: {
        key: process.env.ENCRYPTION_KEY || '', // 32-char AES key
    }
};
