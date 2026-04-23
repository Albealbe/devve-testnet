import { proxyDevvio } from './_lib/devvio.js';

export default function handler(req, res) {
    return proxyDevvio(req, res, {
        endpoint: '/core/wallet/balances',
        requireAuth: true,
        requiredFields: ['coinIds'],
        buildPayload: ({ coinIds }, apiKey) => ({
            coinIds,
            apikey: apiKey,
        }),
    });
}
