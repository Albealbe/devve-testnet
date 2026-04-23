import { createHash } from 'crypto';
import { proxyDevvio } from './_lib/devvio.js';

/**
 * Generate the transaction checksum: sha256(coin_id + api_key + amount + client_id).
 * Inputs are coerced to strings so a missing field fails loudly upstream
 * instead of silently hashing the literal "undefined".
 */
function generateChecksum(coinId, apiKey, amount, clientId) {
    const parts = [coinId, apiKey, amount, clientId];
    if (parts.some((p) => p === undefined || p === null || p === '')) {
        throw new Error('Checksum inputs missing.');
    }
    return createHash('sha256').update(parts.map(String).join('')).digest('hex');
}

export default function handler(req, res) {
    return proxyDevvio(req, res, {
        endpoint: '/core/asset/create',
        requireAuth: true,
        requiredFields: ['coinId', 'amount', 'clientId'],
        buildPayload: ({ coinId, amount, clientId }, apiKey) => ({
            coinId,
            amount,
            clientId,
            checksum: generateChecksum(coinId, apiKey, amount, clientId),
            apikey: apiKey,
        }),
    });
}
