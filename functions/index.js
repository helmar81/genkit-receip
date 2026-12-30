import { onRequest } from 'firebase-functions/v2/https';
import { getRequest, setResponse } from '@sveltejs/kit/node';
import { Server } from './server/index.js';
import { manifest } from './server/manifest.js';

const server = new Server(manifest);
let ready;

function ensureServerReady() {
	if (!ready) {
		ready = server.init({ env: process.env });
	}
	return ready;
}

/**
 * Converts an incoming Cloud Functions HTTP request into a Web Request for SvelteKit,
 * using `req.rawBody` when the Functions Framework has already buffered the request body.
 */
function toWebRequest(req, res) {
	const protocol = req.headers['x-forwarded-proto'] || 'https';
	const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
	const base = `${protocol}://${host}`;
	const hasBody = req.method !== 'GET' && req.method !== 'HEAD';

	if (!hasBody || req.rawBody !== undefined) {
		const url = new URL(req.url || '/', base);
		const headers = new Headers();
		for (const [key, value] of Object.entries(req.headers)) {
			if (value === undefined) continue;
			if (Array.isArray(value)) {
				for (const item of value) headers.append(key, item);
			} else {
				headers.set(key, value);
			}
		}

		return new Request(url.href, {
			method: req.method,
			headers,
			body: hasBody ? req.rawBody : undefined
		});
	}

	return getRequest({ request: req, response: res, base });
}

function getClientAddress(req) {
	const forwarded = req.headers['x-forwarded-for'];
	if (typeof forwarded === 'string' && forwarded.length > 0) {
		return forwarded.split(',')[0].trim();
	}
	return req.socket?.remoteAddress || '127.0.0.1';
}

export const ssrchefbea = onRequest(
	{ region: 'europe-west1', invoker: 'public' },
	async (req, res) => {
		await ensureServerReady();
		const request = toWebRequest(req, res);
		const response = await server.respond(request, {
			getClientAddress: () => getClientAddress(req)
		});
		setResponse(res, response);
	}
);
