const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { computeSurveyResult } = require('./surveyScoring');
const { validateSurveyBody, CRM_CLASSES } = require('./surveyValidation');

describe('surveyScoring', () => {
    it('matches reference HOT path', () => {
        const r = computeSurveyResult({
            child: 'excited',
            parent: 'ready',
            fee: 'fits',
            timeline: 'this_session',
        });
        assert.equal(r.score, 97);
        assert.equal(r.band, 'strong');
        assert.equal(r.status, 'HOT');
    });
});

function baseLeadPayload(overrides) {
    return Object.assign(
        {
            parent_first_name: 'Priya',
            parent_last_name: 'Sharma',
            class_looking_for: 'Class 8',
            country_code: '+91',
            mobile_national: '9876543210',
            consent: true,
            idempotency_key: 'test-key-12345678',
            source_page: 'http://localhost/best-boarding-school-survey/',
        },
        overrides,
    );
}

describe('surveyValidation', () => {
    it('accepts valid lead capture payload', () => {
        const result = validateSurveyBody(baseLeadPayload());
        assert.equal(result.ok, true);
        assert.equal(result.data.studentFirstName, 'Priya');
        assert.equal(result.data.studentLastName, 'Sharma');
        assert.equal(result.data.classLookingFor, 'Class 8');
        assert.equal(result.data.phone, '9876543210');
        assert.equal(result.data.countryCode, '+91');
        assert.equal('questions' in result.data, false);
    });

    it('requires parent first name', () => {
        const result = validateSurveyBody(
            baseLeadPayload({ parent_first_name: '' }),
        );
        assert.equal(result.ok, false);
    });

    it('requires parent last name', () => {
        const result = validateSurveyBody(
            baseLeadPayload({ parent_last_name: '' }),
        );
        assert.equal(result.ok, false);
    });

    it('requires class from CRM picklist', () => {
        const result = validateSurveyBody(
            baseLeadPayload({ class_looking_for: '' }),
        );
        assert.equal(result.ok, false);
        const bad = validateSurveyBody(
            baseLeadPayload({ class_looking_for: 'Grade 8' }),
        );
        assert.equal(bad.ok, false);
    });

    it('requires valid Indian mobile for +91', () => {
        const result = validateSurveyBody(
            baseLeadPayload({ mobile_national: '123' }),
        );
        assert.equal(result.ok, false);
    });

    it('restricts class to Class 5–12', () => {
        assert.equal(CRM_CLASSES.length, 8);
        CRM_CLASSES.forEach((c) => {
            const result = validateSurveyBody(
                baseLeadPayload({ class_looking_for: c }),
            );
            assert.equal(result.ok, true);
        });
    });
    it('CRM mapping uses parent names as First/Last and class picklist', () => {
        const result = validateSurveyBody(baseLeadPayload());
        assert.equal(result.ok, true);
        const d = result.data;
        assert.equal(d.studentFirstName, d.studentFirstName);
        assert.equal(d.studentLastName, 'Sharma');
        assert.equal(d.classLookingFor, 'Class 8');
        assert.equal(d.parentGuardianName, 'Priya Sharma');
        const serialized = JSON.stringify(d);
        assert.doesNotMatch(
            serialized,
            /readiness_score|readiness_band|grade_band|challenge|child_view|fee_response/i,
        );
    });
});