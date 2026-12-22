require('dotenv').config();

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const { parseUtmFromPageUrl } = require('./utmAttribution');
const { classifyZohoLandingPageLeadOutcome, CRM_OUTCOMES } =
    require('./zohoLeadOutcome');
const {
    sendLeadCreatedConversion,
    getClientIp,
} = require('./openaiConversionsApi');
const { validateSurveyBody } = require('./surveyValidation');
const {
    getCachedResponse,
    setCachedResponse,
} = require('./surveyIdempotency');
const {
    classifySurveyZohoOutcome,
    SURVEY_OUTCOMES,
    buildSurveySuccessMessage,
} = require('./surveyZohoOutcome');
const {
    validatePartialEnquiryBody,
    buildPartialLeadBody,
    classifyPartialZohoResponse,
} = require('./partialEnquiry');
const { buildZohoLeadPayload } = require('./zohoLeadPayload');
const { buildLeadMobileCacheKey } = require('./partialLeadIdentity');
const { getOrCreateConversionEventId } = require('./leadConversionIdempotency');
const {
    markRecentFullEnquiry,
    shouldSkipPartialAfterRecentFull,
    isFullEnquiryWithRealNames,
} = require('./recentFullEnquiryGuard');
const { validateLandingPagePhone } = require('./enquiryPhoneValidation');
const { getTrustedVisitorCountry } = require('./visitorCountry');
const { isBlockedStaticPath } = require('./staticPathBlock');

const PARTIAL_ENQUIRY_ZOHO_ENABLED =
    (process.env.PARTIAL_ENQUIRY_ZOHO_ENABLED || 'false').toLowerCase() ===
    'true';

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3010;
const STATIC_ROOT = path.join(__dirname, '..');
/** Optional, e.g. /best-boarding-school-india when the landing is not at domain root */
const LANDING_BASE_PATH = (process.env.LANDING_BASE_PATH || '').replace(/\/$/, '');
/** Comma-separated extra slugs, e.g. /best-boarding-school-india-v1 (folder name must match slug) */
const LANDING_VARIANT_PATHS = (process.env.LANDING_VARIANT_PATHS || '')
    .split(',')
    .map((p) => p.trim().replace(/\/$/, ''))
    .filter(Boolean);

function collectLandingPaths() {
    const paths = new Set();
    if (LANDING_BASE_PATH) paths.add(LANDING_BASE_PATH);
    LANDING_VARIANT_PATHS.forEach((p) => paths.add(p));
    return [...paths];
}

function mountLandingAt(basePath) {
    const slug = basePath.replace(/^\//, '');
    const variantDir = path.join(STATIC_ROOT, slug);
    const hasVariantDir =
        fs.existsSync(variantDir) && fs.statSync(variantDir).isDirectory();

    if (hasVariantDir) {
        app.use(
            basePath,
            express.static(variantDir, { index: 'index.html', fallthrough: true }),
        );
    }
    app.use(basePath, express.static(STATIC_ROOT, { index: 'index.html' }));
}
const PUBLIC_SITE_URL = (
    process.env.PUBLIC_SITE_URL ||
    'https://admission-enquiry.theacademiccity.com'
).replace(/\/$/, '');

const ZOHO_ENDPOINT =
    'https://www.zohoapis.in/crm/v2/functions/landingpagecreatelead/actions/execute';
const ZOHO_ZAPIKEY = (process.env.ZOHO_ZAPIKEY || '').trim();

if (!ZOHO_ZAPIKEY) {
    console.error(
        'Fatal: ZOHO_ZAPIKEY is not set. Add it to server/.env (see server/env.example).',
    );
    process.exit(1);
}

const corsOrigins = new Set([
    PUBLIC_SITE_URL,
    'http://localhost:8765',
    'http://localhost:3010',
    'http://127.0.0.1:8765',
]);
if (process.env.CLIENT_URL) {
    corsOrigins.add(process.env.CLIENT_URL.replace(/\/$/, ''));
}

app.use(
    cors({
        origin(origin, callback) {
            if (!origin) return callback(null, true);
            const normalized = origin.replace(/\/$/, '');
            if (
                corsOrigins.has(normalized) ||
                /^https:\/\/([a-z0-9-]+\.)?theacademiccity\.com$/i.test(normalized)
            ) {
                return callback(null, true);
            }
            return callback(null, false);
        },
    }),
);
app.use(express.json());

app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});

async function submitLeadToZoho(body, req) {
    const leadData = buildZohoLeadPayload(body, req);
    const response = await axios.post(ZOHO_ENDPOINT, leadData, {
        headers: { 'Content-Type': 'application/json' },
        params: { auth_type: 'apikey', zapikey: ZOHO_ZAPIKEY },
    });
    return response.data;
}

function handleZohoError(error, res, format) {
    if (error.response) {
        const payload =
            format === 'enquiry'
                ? {
                      success: false,
                      message: 'Error adding lead',
                      crm_outcome: 'transport_error',
                      conversion_eligible: false,
                  }
                : {
                      status: 'error',
                      message: 'Error adding lead',
                      error: error.response.data,
                  };
        res.status(error.response.status).json(payload);
        return;
    }

    const payload =
        format === 'enquiry'
            ? {
                  success: false,
                  message: 'Internal server error',
                  crm_outcome: 'transport_error',
                  conversion_eligible: false,
              }
            : { status: 'error', message: 'Internal server error', error: error.message };
    res.status(500).json(payload);
}

function createConversionEventId() {
    return `tacs-lead-${crypto.randomUUID()}`;
}

function buildEnquirySuccessMessage(outcome) {
    if (outcome.crm_outcome === CRM_OUTCOMES.DUPLICATE) {
        return 'Your enquiry has been received.';
    }
    return 'Lead added successfully';
}

function buildEnquiryFailureMessage(outcome) {
    if (outcome.crm_outcome === CRM_OUTCOMES.MALFORMED) {
        return 'Something went wrong. Please try again.';
    }
    return 'Error adding lead';
}

function scheduleOpenAiLeadCreatedCapi(req, capiParams) {
    setImmediate(() => {
        sendLeadCreatedConversion(capiParams).catch(() => {
            /* logged inside sendLeadCreatedConversion */
        });
    });
}

app.get('/test', (req, res) => {
    res.json({ status: 'success', message: 'Server is running!' });
});

/** Trusted CDN/geo header only — no IP database lookup; null if header absent. */
app.get('/api/visitor-country', (req, res) => {
    const result = getTrustedVisitorCountry(req);
    res.status(200).json({
        country: result.country,
        source: result.source,
        trusted_signal: result.trusted_signal,
        proxy_trusted: result.proxy_trusted,
    });
});

app.post('/addleads', async (req, res) => {
    try {
        const data = await submitLeadToZoho(req.body, req);
        res.status(200).json({
            status: 'success',
            message: 'Lead added successfully',
            data,
        });
    } catch (error) {
        handleZohoError(error, res, 'addleads');
    }
});

function normalizeCountryCode(countryCode) {
    const raw = (countryCode || '+91').trim().replace(/\s+/g, '');
    if (!raw) return '+91';
    return raw.startsWith('+') ? raw : `+${raw.replace(/\D/g, '')}`;
}

function normalizeEnquiryPhone(mobile, countryCode) {
    const raw = (mobile || '').trim();
    if (!raw) return '';
    if (raw.startsWith('+')) return raw.replace(/\s+/g, '');
    const dial = normalizeCountryCode(countryCode);
    const national = raw.replace(/\D/g, '');
    return `${dial}${national}`;
}

/** National number for Zoho Mobile when Country_Code is sent separately */
function nationalMobileForCrm(phoneE164, countryCode) {
    const dial = normalizeCountryCode(countryCode);
    const full = (phoneE164 || '').replace(/\s+/g, '');
    if (!full) return '';
    if (full.startsWith(dial)) return full.slice(dial.length);
    const digits = full.replace(/\D/g, '');
    const dialDigits = dial.replace(/\D/g, '');
    if (dialDigits && digits.startsWith(dialDigits)) {
        return digits.slice(dialDigits.length);
    }
    return digits;
}

function buildSurveyFailureMessage(outcome) {
    if (outcome.crm_outcome === SURVEY_OUTCOMES.DUPLICATE_UNVERIFIED) {
        return 'We could not confirm your submission. Please try again or call admissions.';
    }
    if (outcome.crm_outcome === SURVEY_OUTCOMES.DUPLICATE_FAILED) {
        return 'We could not update your existing enquiry. Please try again or call admissions.';
    }
    return buildEnquiryFailureMessage(outcome);
}

/** Boarding Readiness Survey */
app.post('/api/survey', async (req, res) => {
    const validation = validateSurveyBody(req.body);
    if (!validation.ok) {
        res.status(400).json({
            success: false,
            message: validation.errors[0] || 'Invalid survey submission.',
            errors: validation.errors,
            crm_outcome: 'validation_error',
            conversion_eligible: false,
        });
        return;
    }

    const { data } = validation;
    const cached = getCachedResponse(data.idempotencyKey);
    if (cached) {
        res.status(200).json(cached);
        return;
    }

    const pageUrl = data.page_url || req.headers.referer || '';
    const utmFromUrl = parseUtmFromPageUrl(pageUrl);
    const dialForCrm = normalizeCountryCode(data.countryCode);
    const phoneE164 = normalizeEnquiryPhone(data.phone, dialForCrm);
    const mobileForCrm = nationalMobileForCrm(phoneE164, dialForCrm);

    const leadBody = {
        studentFirstName: data.studentFirstName,
        studentLastName: data.studentLastName,
        parentGuardianName: data.parentGuardianName,
        parentName: data.parentGuardianName,
        email: '',
        phone: mobileForCrm,
        countryCode: dialForCrm,
        preferredCampus: data.preferredCampus,
        classLookingFor: data.classLookingFor,
        formType: data.formType,
        currentURL: pageUrl,
        utm_source:
            req.body.utm_source || utmFromUrl.utm_source,
        utm_medium: req.body.utm_medium || utmFromUrl.utm_medium,
        utm_campaign: req.body.utm_campaign || utmFromUrl.utm_campaign,
        adgroup: req.body.adgroup || utmFromUrl.adgroup,
        utm_term: req.body.utm_term || utmFromUrl.utm_term,
        utm_content: req.body.utm_content || utmFromUrl.utm_content,
        utm_device: req.body.utm_device || utmFromUrl.utm_device,
        A: req.body.A || utmFromUrl.A,
        G: req.body.G || utmFromUrl.G,
        HI: req.body.HI || utmFromUrl.HI,
    };

    try {
        const zohoExecuteBody = await submitLeadToZoho(leadBody, req);
        const outcome = classifySurveyZohoOutcome(zohoExecuteBody);

        if (!outcome.submission_success) {
            const failPayload = {
                success: false,
                message: buildSurveyFailureMessage(outcome),
                crm_outcome: outcome.crm_outcome,
                conversion_eligible: false,
            };
            res.status(200).json(failPayload);
            return;
        }

        const conversion_eligible = outcome.conversion_eligible === true;
        const conversion_event_id = conversion_eligible
            ? createConversionEventId()
            : undefined;
        const conversionTimestampMs = Date.now();

        const responsePayload = {
            success: true,
            message: buildSurveySuccessMessage(outcome),
            crm_outcome: outcome.crm_outcome,
            conversion_eligible,
        };
        if (conversion_event_id) {
            responsePayload.conversion_event_id = conversion_event_id;
        }

        setCachedResponse(data.idempotencyKey, responsePayload);
        res.status(200).json(responsePayload);

        if (conversion_eligible && conversion_event_id) {
            scheduleOpenAiLeadCreatedCapi(req, {
                eventId: conversion_event_id,
                timestampMs: conversionTimestampMs,
                sourceUrl: pageUrl,
                oppref: (req.body.oppref || '').trim(),
                obref: (req.body.obref || '').trim(),
                phoneE164,
                email: '',
                zohoLeadId: outcome.leadId,
                ipAddress: getClientIp(req),
                userAgent: req.headers['user-agent'],
            });
        }
    } catch (error) {
        handleZohoError(error, res, 'enquiry');
    }
});

/** Partial mobile capture — no conversion signals */
app.post('/api/enquiry-partial', async (req, res) => {
    const validation = validatePartialEnquiryBody(req.body);
    if (!validation.ok) {
        res.status(400).json({
            success: false,
            partial: true,
            message: validation.errors[0],
            crm_outcome: 'validation_error',
            conversion_eligible: false,
        });
        return;
    }

    if (!PARTIAL_ENQUIRY_ZOHO_ENABLED) {
        res.status(503).json({
            success: false,
            partial: true,
            message: 'partial_enquiry_disabled',
            crm_outcome: 'disabled',
            conversion_eligible: false,
        });
        return;
    }

    if (
        shouldSkipPartialAfterRecentFull(
            validation.phone.dial,
            validation.phone.national,
        )
    ) {
        res.status(200).json({
            success: true,
            partial: true,
            message: 'Partial enquiry skipped after recent full submission.',
            crm_outcome: 'skipped_after_full',
            conversion_eligible: false,
        });
        return;
    }

    const leadBody = buildPartialLeadBody(req.body, req, validation.phone);

    try {
        const zohoExecuteBody = await submitLeadToZoho(leadBody, req);
        const result = classifyPartialZohoResponse(zohoExecuteBody);
        res.status(200).json({
            success: result.success,
            partial: true,
            message: result.message,
            crm_outcome: result.crm_outcome,
            conversion_eligible: false,
            leadId: result.leadId,
        });
    } catch (error) {
        handleZohoError(error, res, 'enquiry');
    }
});

/** Landing Page 1 — enquiry modal + inline form */
app.post('/api/enquiry', async (req, res) => {
    const {
        fname,
        lname,
        mobile,
        country_code,
        selectclass,
        campus,
        email,
        intent,
        page_url,
    } = req.body;

    const phoneResult = validateLandingPagePhone(mobile, country_code);
    if (!phoneResult.ok) {
        res.status(400).json({
            success: false,
            message: phoneResult.error,
            crm_outcome: 'validation_error',
            conversion_eligible: false,
        });
        return;
    }

    const pageUrl = page_url || req.headers.referer || '';
    const utmFromUrl = parseUtmFromPageUrl(pageUrl);
    const formType =
        intent === 'brochure' ? 'Brochure Download' : 'General Inquiry';
    const dialForCrm = phoneResult.dial;
    const mobileForCrm = phoneResult.national;

    const leadBody = {
        studentFirstName: fname || '',
        studentLastName: lname || '',
        email: (email || '').trim(),
        countryCode: dialForCrm,
        phone: mobileForCrm,
        preferredCampus: campus || 'Bangalore',
        classLookingFor: selectclass || '',
        formType,
        currentURL: pageUrl,
        utm_source: req.body.utm_source || utmFromUrl.utm_source,
        utm_medium: req.body.utm_medium || utmFromUrl.utm_medium,
        utm_campaign: req.body.utm_campaign || utmFromUrl.utm_campaign,
        adgroup: req.body.adgroup || utmFromUrl.adgroup,
        utm_term: req.body.utm_term || utmFromUrl.utm_term,
        utm_content: req.body.utm_content || utmFromUrl.utm_content,
        utm_device: req.body.utm_device || utmFromUrl.utm_device,
        A: req.body.A || utmFromUrl.A,
        G: req.body.G || utmFromUrl.G,
        HI: req.body.HI || utmFromUrl.HI,
    };

    try {
        const zohoExecuteBody = await submitLeadToZoho(leadBody, req);
        const outcome = classifyZohoLandingPageLeadOutcome(zohoExecuteBody);

        if (
            outcome.crm_outcome === CRM_OUTCOMES.CRM_ERROR ||
            outcome.crm_outcome === CRM_OUTCOMES.EXECUTE_FAILED ||
            outcome.crm_outcome === CRM_OUTCOMES.MALFORMED
        ) {
            res.status(200).json({
                success: false,
                message: buildEnquiryFailureMessage(outcome),
                crm_outcome: outcome.crm_outcome,
                conversion_eligible: false,
            });
            return;
        }

        let conversion_event_id;
        let conversionReplay = false;
        if (outcome.conversion_eligible) {
            const cacheKey = buildLeadMobileCacheKey(dialForCrm, mobileForCrm);
            const idem = getOrCreateConversionEventId(cacheKey, createConversionEventId);
            conversion_event_id = idem.eventId;
            conversionReplay = idem.replay;
        }
        const conversionTimestampMs = Date.now();

        const responsePayload = {
            success: true,
            message: buildEnquirySuccessMessage(outcome),
            crm_outcome: outcome.crm_outcome,
            conversion_eligible: outcome.conversion_eligible,
        };
        if (conversion_event_id) {
            responsePayload.conversion_event_id = conversion_event_id;
        }

        if (
            responsePayload.success &&
            isFullEnquiryWithRealNames(fname, lname)
        ) {
            markRecentFullEnquiry(dialForCrm, mobileForCrm);
        }

        res.status(200).json(responsePayload);

        if (outcome.conversion_eligible && conversion_event_id && !conversionReplay) {
            scheduleOpenAiLeadCreatedCapi(req, {
                eventId: conversion_event_id,
                timestampMs: conversionTimestampMs,
                sourceUrl: pageUrl,
                oppref: (req.body.oppref || '').trim(),
                obref: (req.body.obref || '').trim(),
                phoneE164,
                email: (email || '').trim(),
                zohoLeadId: outcome.leadId,
                ipAddress: getClientIp(req),
                userAgent: req.headers['user-agent'],
            });
        }
    } catch (error) {
        handleZohoError(error, res, 'enquiry');
    }
});

app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (isBlockedStaticPath(req.path)) {
        return res.status(404).type('text/plain').send('Not found');
    }
    next();
});

const landingPaths = collectLandingPaths();
if (landingPaths.length) {
    landingPaths.forEach(mountLandingAt);
} else {
    app.use(express.static(STATIC_ROOT, { index: 'index.html' }));
}

app.listen(PORT, () => {
    const landingUrl = LANDING_BASE_PATH
        ? `${PUBLIC_SITE_URL}${LANDING_BASE_PATH}/`
        : `${PUBLIC_SITE_URL}/`;
    console.log(`Server listening on http://localhost:${PORT}`);
    console.log(`Enquiry API: http://localhost:${PORT}/api/enquiry`);
    console.log(
        `Partial enquiry API: http://localhost:${PORT}/api/enquiry-partial (ZOHO ${PARTIAL_ENQUIRY_ZOHO_ENABLED ? 'enabled' : 'disabled'})`,
    );
    console.log(`Survey API: http://localhost:${PORT}/api/survey`);
    console.log(`Configured public site: ${PUBLIC_SITE_URL}`);
    if (landingPaths.length) {
        console.log(`Static landing paths: ${landingPaths.join(', ')}`);
    }
    console.log(`Expected live landing URL (set PUBLIC_SITE_URL): ${landingUrl}`);
    LANDING_VARIANT_PATHS.forEach((variantPath) => {
        console.log(`Variant URL: ${PUBLIC_SITE_URL}${variantPath}/`);
    });
});
