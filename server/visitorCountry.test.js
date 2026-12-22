const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const {
    normalizeTrustedCountryIso,
    getTrustedVisitorCountry,
    isGeoHeaderChannelTrusted,
    ipInTrustedCidrs,
    EDGE_TRUST_HEADER,
} = require('./visitorCountry');

describe('normalizeTrustedCountryIso', () => {
    it('accepts IN', () => {
        assert.equal(normalizeTrustedCountryIso('in'), 'IN');
    });

    it('rejects unknown CDN tokens', () => {
        assert.equal(normalizeTrustedCountryIso('XX'), null);
        assert.equal(normalizeTrustedCountryIso('T1'), null);
    });
});

describe('getTrustedVisitorCountry', () => {
    it('returns IN from cf-ipcountry when proxy trust off', () => {
        const r = getTrustedVisitorCountry({
            headers: { 'cf-ipcountry': 'IN' },
            socket: { remoteAddress: '203.0.113.10' },
        });
        assert.equal(r.country, 'IN');
    });

    it('returns unknown when no trusted header present', () => {
        const r = getTrustedVisitorCountry({ headers: {}, socket: {} });
        assert.equal(r.country, null);
    });
});

describe('geo header spoof hardening', () => {
    const prevReq = process.env.VISITOR_COUNTRY_REQUIRE_TRUSTED_PROXY;
    const prevSecret = process.env.VISITOR_COUNTRY_EDGE_SECRET;
    const prevCidrs = process.env.VISITOR_COUNTRY_TRUSTED_PROXY_CIDRS;

    afterEach(() => {
        if (prevReq === undefined) delete process.env.VISITOR_COUNTRY_REQUIRE_TRUSTED_PROXY;
        else process.env.VISITOR_COUNTRY_REQUIRE_TRUSTED_PROXY = prevReq;
        if (prevSecret === undefined) delete process.env.VISITOR_COUNTRY_EDGE_SECRET;
        else process.env.VISITOR_COUNTRY_EDGE_SECRET = prevSecret;
        if (prevCidrs === undefined) delete process.env.VISITOR_COUNTRY_TRUSTED_PROXY_CIDRS;
        else process.env.VISITOR_COUNTRY_TRUSTED_PROXY_CIDRS = prevCidrs;
    });

    it('client-supplied cf-ray alone does not establish trust', () => {
        process.env.VISITOR_COUNTRY_REQUIRE_TRUSTED_PROXY = 'true';
        process.env.VISITOR_COUNTRY_EDGE_SECRET = '';
        process.env.VISITOR_COUNTRY_TRUSTED_PROXY_CIDRS = '';
        const req = {
            headers: { 'cf-ipcountry': 'IN', 'cf-ray': 'fake-from-client' },
            socket: { remoteAddress: '203.0.113.10' },
        };
        assert.equal(isGeoHeaderChannelTrusted(req), false);
        assert.equal(getTrustedVisitorCountry(req).country, null);
    });

    it('trusts geo when edge secret header matches', () => {
        process.env.VISITOR_COUNTRY_REQUIRE_TRUSTED_PROXY = 'true';
        process.env.VISITOR_COUNTRY_EDGE_SECRET = 'edge-secret-value';
        const req = {
            headers: {
                'cf-ipcountry': 'IN',
                [EDGE_TRUST_HEADER]: 'edge-secret-value',
            },
            socket: { remoteAddress: '203.0.113.10' },
        };
        assert.equal(isGeoHeaderChannelTrusted(req), true);
        assert.equal(getTrustedVisitorCountry(req).country, 'IN');
    });

    it('trusts geo when direct TCP peer is in configured CIDR', () => {
        process.env.VISITOR_COUNTRY_REQUIRE_TRUSTED_PROXY = 'true';
        process.env.VISITOR_COUNTRY_TRUSTED_PROXY_CIDRS = '203.0.113.0/24';
        assert.equal(ipInTrustedCidrs('203.0.113.50', ['203.0.113.0/24']), true);
        const req = {
            headers: { 'cf-ipcountry': 'US' },
            socket: { remoteAddress: '203.0.113.50' },
        };
        assert.equal(getTrustedVisitorCountry(req).country, 'US');
    });
});