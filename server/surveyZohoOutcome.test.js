const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
    classifySurveyZohoOutcome,
    SURVEY_OUTCOMES,
    buildSurveySuccessMessage,
} = require('./surveyZohoOutcome');
const { CRM_OUTCOMES } = require('./zohoLeadOutcome');

const fixturesDir = path.join(__dirname, 'fixtures');

function loadFixture(name) {
    return JSON.parse(fs.readFileSync(path.join(fixturesDir, name), 'utf8'));
}

describe('classifySurveyZohoOutcome', () => {
    it('created lead is submission + conversion eligible', () => {
        const body = loadFixture('zoho-execute-created.json');
        const r = classifySurveyZohoOutcome(body);
        assert.equal(r.crm_outcome, CRM_OUTCOMES.CREATED);
        assert.equal(r.submission_success, true);
        assert.equal(r.conversion_eligible, true);
    });

    it('legacy DUPLICATE_DATA alone is not submission or conversion eligible', () => {
        const body = loadFixture('zoho-execute-duplicate.json');
        const r = classifySurveyZohoOutcome(body);
        assert.equal(r.crm_outcome, SURVEY_OUTCOMES.DUPLICATE_UNVERIFIED);
        assert.equal(r.submission_success, false);
        assert.equal(r.conversion_eligible, false);
    });

    it('DUPLICATE_DATA with re_enquiry_success true is verified', () => {
        const body = loadFixture('zoho-execute-duplicate-verified.json');
        const r = classifySurveyZohoOutcome(body);
        assert.equal(r.crm_outcome, CRM_OUTCOMES.DUPLICATE);
        assert.equal(r.submission_success, true);
        assert.equal(r.conversion_eligible, true);
        assert.equal(r.duplicate_verified, true);
    });

    it('DUPLICATE_DATA with re_enquiry_success false is failed', () => {
        const body = loadFixture('zoho-execute-duplicate-failed.json');
        const r = classifySurveyZohoOutcome(body);
        assert.equal(r.crm_outcome, SURVEY_OUTCOMES.DUPLICATE_FAILED);
        assert.equal(r.submission_success, false);
        assert.equal(r.conversion_eligible, false);
    });

    it('CRM validation error fails closed', () => {
        const body = loadFixture('zoho-execute-crm-error.json');
        const r = classifySurveyZohoOutcome(body);
        assert.equal(r.submission_success, false);
        assert.equal(r.conversion_eligible, false);
    });
});

describe('buildSurveySuccessMessage', () => {
    it('uses duplicate copy only when duplicate_verified', () => {
        const created = classifySurveyZohoOutcome(
            loadFixture('zoho-execute-created.json'),
        );
        assert.equal(
            buildSurveySuccessMessage(created),
            'Lead added successfully',
        );

        const verified = classifySurveyZohoOutcome(
            loadFixture('zoho-execute-duplicate-verified.json'),
        );
        assert.equal(verified.duplicate_verified, true);
        assert.equal(
            buildSurveySuccessMessage(verified),
            'Your enquiry has been received.',
        );

        const unverified = classifySurveyZohoOutcome(
            loadFixture('zoho-execute-duplicate.json'),
        );
        assert.notEqual(
            buildSurveySuccessMessage(unverified),
            'Your enquiry has been received.',
        );
    });
});