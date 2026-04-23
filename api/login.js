import { proxyDevvio } from './_lib/devvio.js';

export default function handler(req, res) {
    return proxyDevvio(req, res, {
        endpoint: '/auth/login',
        requiredFields: ['username', 'password'],
        buildPayload: ({ username, password }, apiKey) => ({
            username,
            password,
            apikey: apiKey,
        }),
    });
}
