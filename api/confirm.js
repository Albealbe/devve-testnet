import { proxyDevvio } from './_lib/devvio.js';

export default function handler(req, res) {
    return proxyDevvio(req, res, {
        endpoint: '/auth/confirmSignUp',
        requiredFields: ['username', 'verifyCode'],
        buildPayload: ({ username, verifyCode }, apiKey) => ({
            username,
            verifyCode,
            apikey: apiKey,
        }),
    });
}
