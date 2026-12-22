const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const Elig = require(path.join(__dirname, '../js/tacs-ads-eligibility.js'));

const approved = {
    privacyDisclosureApproved: true,
    indiaOnlyAdvertisingEnabled: true,
    internationalAdvertisingOptInEnabled: true,
};

describe('computeAdUserDataGranted', () => {
    it('fail-closed when privacy not approved', () => {
        assert.equal(
            Elig.computeAdUserDataGranted(
                { privacyDisclosureApproved: false, indiaOnlyAdvertisingEnabled: true },
                'IN',
                null,
            ),
            false,
        );
    });

    it('Indian visitor still blocked without approved privacy disclosure', () => {
        assert.equal(
            Elig.computeAdUserDataGranted(
                {
                    privacyDisclosureApproved: false,
                    indiaOnlyAdvertisingEnabled: true,
                    internationalAdvertisingOptInEnabled: true,
                },
                'IN',
                Elig.INTL_CONSENT_GRANTED,
            ),
            false,
        );
    });

    it('Indian visitor with india flag — no opt-in required when privacy approved', () => {
        assert.equal(Elig.computeAdUserDataGranted(approved, 'IN', null), true);
        assert.equal(
            Elig.computeAdUserDataGranted(approved, 'IN', Elig.INTL_CONSENT_DENIED),
            true,
        );
    });

    it('US visitor requires granted international consent', () => {
        assert.equal(Elig.computeAdUserDataGranted(approved, 'US', null), false);
        assert.equal(
            Elig.computeAdUserDataGranted(approved, 'US', Elig.INTL_CONSENT_DENIED),
            false,
        );
        assert.equal(
            Elig.computeAdUserDataGranted(approved, 'US', Elig.INTL_CONSENT_GRANTED),
            true,
        );
    });

    it('unknown country treated like international', () => {
        assert.equal(Elig.computeAdUserDataGranted(approved, null, null), false);
        assert.equal(
            Elig.computeAdUserDataGranted(approved, null, Elig.INTL_CONSENT_GRANTED),
            true,
        );
    });

    it('international path off — non-IN never granted', () => {
        const indiaOnly = {
            privacyDisclosureApproved: true,
            indiaOnlyAdvertisingEnabled: true,
            internationalAdvertisingOptInEnabled: false,
        };
        assert.equal(
            Elig.computeAdUserDataGranted(indiaOnly, 'US', Elig.INTL_CONSENT_GRANTED),
            false,
        );
    });
});

describe('shouldShowInternationalPrompt', () => {
    it('shows when intl path active and no decision', () => {
        assert.equal(Elig.shouldShowInternationalPrompt(approved, 'US', null), true);
        assert.equal(Elig.shouldShowInternationalPrompt(approved, null, null), true);
    });

    it('hidden after accept or decline', () => {
        assert.equal(
            Elig.shouldShowInternationalPrompt(approved, 'US', Elig.INTL_CONSENT_GRANTED),
            false,
        );
        assert.equal(
            Elig.shouldShowInternationalPrompt(approved, 'US', Elig.INTL_CONSENT_DENIED),
            false,
        );
    });

    it('not shown for verified India', () => {
        assert.equal(Elig.shouldShowInternationalPrompt(approved, 'IN', null), false);
    });
});