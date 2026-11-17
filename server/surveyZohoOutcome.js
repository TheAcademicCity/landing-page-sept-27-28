/**
 * Survey-only Zoho outcome rules — stricter than enquiry (/api/enquiry unchanged).
 *
 * Deluge contract (proposed — see best-boarding-school-survey/DELUGE-PROPOSAL.md):
 * - New lead: inner.code SUCCESS + id
 * - Duplicate re-enquiry OK: inner.code DUPLICATE_UPDATED, or DUPLICATE_DATA + re_enquiry_success true
 * - Duplicate re-enquiry failed: inner.code DUPLICATE_FAILED or DUPLICATE_DATA + re_enquiry_success false
 */

const {
    classifyZohoLandingPageLeadOutcome,
    CRM_OUTCOMES,
    parseDelugeOutput,
} = require('./zohoLeadOutcome');

const SURVEY_OUTCOMES = Object.freeze({
    ...CRM_OUTCOMES,
    DUPLICATE_UNVERIFIED: 'duplicate_unverified',
    DUPLICATE_FAILED: 'duplicate_failed',
});

function getDelugeInner(zohoExecuteBody) {
    if (!zohoExecuteBody || typeof zohoExecuteBody !== 'object') return null;
    const rawOutput = zohoExecuteBody.details && zohoExecuteBody.details.output;
    const parsed = parseDelugeOutput(rawOutput);
    return parsed.ok ? parsed.inner : null;
}

function isVerifiedDuplicateReEnquiry(inner) {
    if (!inner || typeof inner !== 'object') return false;
    const code = inner.code != null ? String(inner.code) : '';
    if (code === 'DUPLICATE_UPDATED') return true;
    if (code === 'DUPLICATE_FAILED') return false;
    if (code === 'DUPLICATE_DATA') {
        if (inner.re_enquiry_success === true) return true;
        if (inner.re_enquiry_success === false) return false;
        return false;
    }
    return false;
}

/**
 * @returns {{
 *   crm_outcome: string,
 *   submission_success: boolean,
 *   conversion_eligible: boolean,
 *   leadId: string|null,
 *   errorCode?: string,
 *   duplicate_verified?: boolean
 * }}
 */
function classifySurveyZohoOutcome(zohoExecuteBody) {
    const base = classifyZohoLandingPageLeadOutcome(zohoExecuteBody);
    const inner = getDelugeInner(zohoExecuteBody);

    if (
        base.crm_outcome === CRM_OUTCOMES.CRM_ERROR ||
        base.crm_outcome === CRM_OUTCOMES.EXECUTE_FAILED ||
        base.crm_outcome === CRM_OUTCOMES.MALFORMED
    ) {
        return {
            crm_outcome: base.crm_outcome,
            submission_success: false,
            conversion_eligible: false,
            leadId: base.leadId,
            errorCode: base.errorCode,
        };
    }

    if (base.crm_outcome === CRM_OUTCOMES.CREATED) {
        return {
            crm_outcome: CRM_OUTCOMES.CREATED,
            submission_success: true,
            conversion_eligible: true,
            leadId: base.leadId,
        };
    }

    if (base.crm_outcome === CRM_OUTCOMES.DUPLICATE) {
        const innerCode = inner && inner.code != null ? String(inner.code) : '';
        if (
            innerCode === 'DUPLICATE_FAILED' ||
            (innerCode === 'DUPLICATE_DATA' && inner.re_enquiry_success === false)
        ) {
            return {
                crm_outcome: SURVEY_OUTCOMES.DUPLICATE_FAILED,
                submission_success: false,
                conversion_eligible: false,
                leadId: base.leadId,
            };
        }
        if (isVerifiedDuplicateReEnquiry(inner)) {
            return {
                crm_outcome: CRM_OUTCOMES.DUPLICATE,
                submission_success: true,
                conversion_eligible: true,
                leadId: base.leadId,
                duplicate_verified: true,
            };
        }
        return {
            crm_outcome: SURVEY_OUTCOMES.DUPLICATE_UNVERIFIED,
            submission_success: false,
            conversion_eligible: false,
            leadId: base.leadId,
            duplicate_verified: false,
        };
    }

    return {
        crm_outcome: base.crm_outcome,
        submission_success: false,
        conversion_eligible: false,
        leadId: base.leadId,
        errorCode: base.errorCode,
    };
}

/** User-facing success copy after verified survey submission (created or verified duplicate). */
function buildSurveySuccessMessage(outcome) {
    if (!outcome || outcome.submission_success !== true) {
        return 'We could not complete your submission. Please try again.';
    }
    if (outcome.duplicate_verified === true) {
        return 'Your enquiry has been received.';
    }
    return 'Lead added successfully';
}

module.exports = {
    classifySurveyZohoOutcome,
    SURVEY_OUTCOMES,
    isVerifiedDuplicateReEnquiry,
    getDelugeInner,
    buildSurveySuccessMessage,
};