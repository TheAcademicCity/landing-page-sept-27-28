/**
 * Partial mobile enquiry → Zoho via landingpagecreatelead.
 * Incomplete leads: First/Last Unknown only — no Form_Type. Never conversion-eligible.
 * Deluge upgrades on full /api/enquiry (SUCCESS + partial_upgrade). See DELUGE-PARTIAL-PROPOSAL.md.
 */

const { parseUtmFromPageUrl } = require('./utmAttribution');
const { classifyZohoLandingPageLeadOutcome, CRM_OUTCOMES } = require('./zohoLeadOutcome');
const { validateLandingPagePhone } = require('./enquiryPhoneValidation');
const { INCOMPLETE_PLACEHOLDER_NAME } = require('./partialLeadIdentity');

const PARTIAL_PLACEHOLDER_NAME = INCOMPLETE_PLACEHOLDER_NAME;
const PARTIAL_CONSENT_BASIS = 'mobile_field_disclosure';
const PARTIAL_DISCLOSURE_VERSION = '20261207';

function validatePartialEnquiryBody(body) {
    const errors = [];
    if (!body || typeof body !== 'object') {
        return { ok: false, errors: ['Invalid request.'] };
    }
    const basis =
        typeof body.consent_basis === 'string' ? body.consent_basis.trim() : '';
    const disclosureVersion =
        typeof body.disclosure_version === 'string'
            ? body.disclosure_version.trim()
            : '';
    if (
        basis !== PARTIAL_CONSENT_BASIS ||
        disclosureVersion !== PARTIAL_DISCLOSURE_VERSION
    ) {
        errors.push(
            'Partial enquiry requires mobile-field disclosure consent basis.',
        );
    }
    const phoneResult = validateLandingPagePhone(body.mobile, body.country_code);
    if (!phoneResult.ok) {
        errors.push(phoneResult.error);
    }
    if (errors.length) {
        return { ok: false, errors };
    }
    return { ok: true, phone: phoneResult };
}

function buildPartialLeadBody(body, req, phoneResult) {
    const pageUrl = body.page_url || req.headers.referer || '';
    const utmFromUrl = parseUtmFromPageUrl(pageUrl);
    return {
        studentFirstName: PARTIAL_PLACEHOLDER_NAME,
        studentLastName: PARTIAL_PLACEHOLDER_NAME,
        email: '',
        countryCode: phoneResult.dial,
        phone: phoneResult.national,
        preferredCampus: (body.campus || 'Bangalore').trim() || 'Bangalore',
        classLookingFor: '',
        omitFormType: true,
        currentURL: pageUrl,
        utm_source: body.utm_source || utmFromUrl.utm_source,
        utm_medium: body.utm_medium || utmFromUrl.utm_medium,
        utm_campaign: body.utm_campaign || utmFromUrl.utm_campaign,
        adgroup: body.adgroup || utmFromUrl.adgroup,
        utm_term: body.utm_term || utmFromUrl.utm_term,
        utm_content: body.utm_content || utmFromUrl.utm_content,
        utm_device: body.utm_device || utmFromUrl.utm_device,
        A: body.A || utmFromUrl.A,
        G: body.G || utmFromUrl.G,
        HI: body.HI || utmFromUrl.HI,
    };
}

/**
 * @param {object} zohoExecuteBody
 * @returns {{ success: boolean, crm_outcome: string, leadId: string|null, message: string }}
 */
function classifyPartialZohoResponse(zohoExecuteBody) {
    const outcome = classifyZohoLandingPageLeadOutcome(zohoExecuteBody);
    if (
        outcome.crm_outcome === CRM_OUTCOMES.CRM_ERROR ||
        outcome.crm_outcome === CRM_OUTCOMES.EXECUTE_FAILED ||
        outcome.crm_outcome === CRM_OUTCOMES.MALFORMED
    ) {
        return {
            success: false,
            crm_outcome: outcome.crm_outcome,
            leadId: outcome.leadId,
            message: 'Could not save partial enquiry.',
        };
    }
    if (
        outcome.crm_outcome === CRM_OUTCOMES.CREATED ||
        outcome.crm_outcome === CRM_OUTCOMES.DUPLICATE
    ) {
        return {
            success: true,
            crm_outcome: outcome.crm_outcome,
            leadId: outcome.leadId,
            message:
                outcome.crm_outcome === CRM_OUTCOMES.DUPLICATE
                    ? 'Partial enquiry already on file.'
                    : 'Partial enquiry saved.',
        };
    }
    return {
        success: false,
        crm_outcome: outcome.crm_outcome,
        leadId: outcome.leadId,
        message: 'Could not save partial enquiry.',
    };
}

module.exports = {
    PARTIAL_PLACEHOLDER_NAME,
    PARTIAL_CONSENT_BASIS,
    PARTIAL_DISCLOSURE_VERSION,
    validatePartialEnquiryBody,
    buildPartialLeadBody,
    classifyPartialZohoResponse,
};