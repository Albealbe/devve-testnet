/**
 * Shared helpers for the Devvio Vercel proxy functions.
 *
 * Every handler has the same shape: validate the HTTP method, read the
 * server-side API key, optionally extract the caller's bearer token,
 * build a Devvio-shaped payload, forward the request, and mirror the
 * upstream response. `proxyDevvio` encapsulates that flow so each
 * handler only declares what is unique to it.
 */

const DEFAULT_BASE_URL = 'https://devve.testnet.devvio.com';

export function getBaseUrl() {
    return process.env.DEVVIO_BASE_URL || DEFAULT_BASE_URL;
}

export function getApiKey() {
    return process.env.DEVVIO_API_KEY || null;
}

export function requireMethod(req, res, method = 'POST') {
    if (req.method !== method) {
        res.status(405).json({ message: 'Method Not Allowed' });
        return false;
    }
    return true;
}

export function extractBearerToken(req) {
    const header = req.headers['authorization'];
    if (!header || typeof header !== 'string') return null;
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) return null;
    return token;
}

/**
 * Validate that every `field` is present on `body`. Returns an array
 * of missing field names (empty when the body is valid).
 */
export function missingFields(body, fields) {
    if (!body || typeof body !== 'object') return fields.slice();
    return fields.filter((field) => {
        const value = body[field];
        return value === undefined || value === null || value === '';
    });
}

/**
 * Proxy a request to Devvio.
 *
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {object} opts
 * @param {string} opts.endpoint - Path appended to the Devvio base URL.
 * @param {string[]} [opts.requiredFields] - Required keys on `req.body`.
 * @param {boolean} [opts.requireAuth] - Whether to forward a bearer token.
 * @param {(body: object, apiKey: string) => object} [opts.buildPayload]
 *   Builds the JSON body sent to Devvio. Defaults to `{ ...body, apikey }`.
 */
export async function proxyDevvio(req, res, opts) {
    if (!requireMethod(req, res)) return;

    const apiKey = getApiKey();
    if (!apiKey) {
        res.status(500).json({ message: 'API key is not configured on the server.' });
        return;
    }

    const body = req.body || {};
    const missing = missingFields(body, opts.requiredFields || []);
    if (missing.length > 0) {
        res.status(400).json({ message: `Missing required field(s): ${missing.join(', ')}` });
        return;
    }

    const headers = { 'Content-Type': 'application/json' };
    if (opts.requireAuth) {
        const token = extractBearerToken(req);
        if (!token) {
            res.status(401).json({ message: 'Unauthorized: missing or malformed bearer token.' });
            return;
        }
        headers['Authorization'] = `Bearer ${token}`;
    }

    const buildPayload = opts.buildPayload || ((data, key) => ({ ...data, apikey: key }));
    const payload = buildPayload(body, apiKey);

    try {
        const upstream = await fetch(`${getBaseUrl()}${opts.endpoint}`, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
        });
        const text = await upstream.text();
        // Mirror the content type so non-JSON errors are not silently rewritten.
        const contentType = upstream.headers.get('content-type') || 'application/json';
        res.status(upstream.status).setHeader('Content-Type', contentType).send(text);
    } catch (err) {
        res.status(502).json({ message: 'Upstream request failed.', error: err.message });
    }
}
