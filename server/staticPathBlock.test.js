const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { isBlockedStaticPath } = require('./staticPathBlock');

describe('isBlockedStaticPath', () => {
    it('blocks consent popup preview at repo root', () => {
        assert.equal(isBlockedStaticPath('/consent-popup-preview.html'), true);
        assert.equal(isBlockedStaticPath('/consent-popup-preview'), true);
    });

    it('blocks dev-only tree', () => {
        assert.equal(isBlockedStaticPath('/dev-only'), true);
        assert.equal(isBlockedStaticPath('/dev-only/foo.html'), true);
    });

    it('allows privacy policy', () => {
        assert.equal(isBlockedStaticPath('/privacy-policy.html'), false);
    });
});