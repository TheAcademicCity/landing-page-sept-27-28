/**
 * Trusted visitor country from infrastructure headers only (no IP geo lookup).
 * Does not infer country from phone, language, or campaign data.
 *
 * Production: set VISITOR_COUNTRY_REQUIRE_TRUSTED_PROXY=true and configure either
 * VISITOR_COUNTRY_TRUSTED_PROXY_CIDRS (TCP peers allowed to send geo headers) and/or
 * VISITOR_COUNTRY_EDGE_SECRET + X-TACS-Edge-Geo-Trust (injected only by your edge nginx).
 * Client-supplied cf-ray / cf-ipcountry alone must NOT establish trust.
 */

const DEFAULT_TRUSTED_HEADERS = [
    'cf-ipcountry',
    'x-vercel-ip-country',
    'cloudfront-viewer-country',
];

const EDGE_TRUST_HEADER = 'x-tacs-edge-geo-trust';

/** Cloudflare / CDN sentinels meaning “unknown” */
const UNKNOWN_ISO_TOKENS = new Set(['', 'XX', 'T1', 'ZZ']);

function envTruthy(name) {
    const v = String(process.env[name] || '')
        .trim()
        .toLowerCase();
    return v === '1' || v === 'true' || v === 'yes';
}

/**
 * @param {string|undefined} raw
 * @returns {string|null} ISO 3166-1 alpha-2 uppercase or null if unknown/invalid
 */
function normalizeTrustedCountryIso(raw) {
    if (raw == null) return null;
    const iso = String(raw).trim().toUpperCase();
    if (UNKNOWN_ISO_TOKENS.has(iso)) return null;
    if (!/^[A-Z]{2}$/.test(iso)) return null;
    return iso;
}

function headerValue(req, name) {
    if (!req || !req.headers) return undefined;
    const lower = String(name).toLowerCase();
    return req.headers[lower] ?? req.headers[name];
}

function normalizeIp(ip) {
    if (!ip) return '';
    let s = String(ip).trim();
    if (s.startsWith('::ffff:')) s = s.slice(7);
    return s;
}

function getDirectRemoteAddress(req) {
    const sock = req && req.socket && req.socket.remoteAddress;
    return normalizeIp(sock);
}

function ipv4ToInt(ip) {
    const parts = String(ip).split('.').map((p) => parseInt(p, 10));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
        return null;
    }
    return (
        ((parts[0] << 24) >>> 0) +
        ((parts[1] << 16) >>> 0) +
        ((parts[2] << 8) >>> 0) +
        (parts[3] >>> 0)
    ) >>> 0;
}

function parseCidr(cidr) {
    const raw = String(cidr || '').trim();
    const slash = raw.indexOf('/');
    if (slash === -1) {
        return { base: ipv4ToInt(raw), mask: 0xffffffff };
    }
    const ip = raw.slice(0, slash);
    const bits = parseInt(raw.slice(slash + 1), 10);
    if (Number.isNaN(bits) || bits < 0 || bits > 32) return null;
    const base = ipv4ToInt(ip);
    if (base == null) return null;
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return { base: base & mask, mask };
}

function ipInTrustedCidrs(ip, cidrs) {
    const target = ipv4ToInt(normalizeIp(ip));
    if (target == null) return false;
    for (const cidr of cidrs) {
        const parsed = parseCidr(cidr);
        if (!parsed) continue;
        if ((target & parsed.mask) === (parsed.base & parsed.mask)) return true;
    }
    return false;
}

function readTrustedProxyCidrs() {
    const raw = (process.env.VISITOR_COUNTRY_TRUSTED_PROXY_CIDRS || '').trim();
    if (!raw) return [];
    return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
}

function hasValidEdgeGeoTrust(req) {
    const secret = (process.env.VISITOR_COUNTRY_EDGE_SECRET || '').trim();
    if (!secret) return false;
    const hdr = headerValue(req, EDGE_TRUST_HEADER);
    return hdr != null && String(hdr) === secret;
}

function isGeoHeaderChannelTrusted(req) {
    if (!envTruthy('VISITOR_COUNTRY_REQUIRE_TRUSTED_PROXY')) {
        return true;
    }
    if (hasValidEdgeGeoTrust(req)) return true;
    const peer = getDirectRemoteAddress(req);
    const cidrs = readTrustedProxyCidrs();
    if (peer && cidrs.length > 0 && ipInTrustedCidrs(peer, cidrs)) return true;
    return false;
}

/**
 * @deprecated Spoofable if origin is exposed; not used for trust decisions.
 */
function hasTrustedProxyMarker() {
    return false;
}

function shouldTrustGeoHeaders(req) {
    return isGeoHeaderChannelTrusted(req);
}

/**
 * @param {import('express').Request} req
 * @returns {{ country: string|null, source: string|null, trusted_signal: boolean, proxy_trusted: boolean }}
 */
function getTrustedVisitorCountry(req) {
    const proxyTrusted = isGeoHeaderChannelTrusted(req);
    if (!proxyTrusted) {
        return {
            country: null,
            source: null,
            trusted_signal: false,
            proxy_trusted: false,
        };
    }

    const configured = (process.env.VISITOR_COUNTRY_HEADER || '').trim();
    if (configured) {
        const iso = normalizeTrustedCountryIso(headerValue(req, configured));
        return {
            country: iso,
            source: iso ? configured : null,
            trusted_signal: iso != null,
            proxy_trusted: true,
        };
    }

    for (const name of DEFAULT_TRUSTED_HEADERS) {
        const iso = normalizeTrustedCountryIso(headerValue(req, name));
        if (iso) {
            return {
                country: iso,
                source: name,
                trusted_signal: true,
                proxy_trusted: true,
            };
        }
    }

    return {
        country: null,
        source: null,
        trusted_signal: false,
        proxy_trusted: true,
    };
}

module.exports = {
    normalizeTrustedCountryIso,
    getTrustedVisitorCountry,
    DEFAULT_TRUSTED_HEADERS,
    getDirectRemoteAddress,
    isGeoHeaderChannelTrusted,
    hasValidEdgeGeoTrust,
    ipInTrustedCidrs,
    parseCidr,
    EDGE_TRUST_HEADER,
    hasTrustedProxyMarker,
    shouldTrustGeoHeaders,
};