import { proxyDevvio } from './_lib/devvio.js';

export default function handler(req, res) {
    return proxyDevvio(req, res, {
        endpoint: '/auth/register',
        requiredFields: ['username', 'password', 'fullName', 'email'],
        buildPayload: ({ username, password, fullName, email }, apiKey) => ({
            username,
            password,
            fullName,
            email,
            apikey: apiKey,
        }),
    });
}
