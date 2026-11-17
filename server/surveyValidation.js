/** CRM lead capture validation for Boarding Readiness Survey (no survey answers to CRM). */

const CRM_CLASSES = [
    'Class 5',
    'Class 6',
    'Class 7',
    'Class 8',
    'Class 9',
    'Class 10',
    'Class 11',
    'Class 12',
];

const MOBILE_IN_RE = /^[6-9]\d{9}$/;
const NAME_RE = /^[\p{L} .'-]{1,50}$/u;

/**
 * @returns {{ ok: true, data: object } | { ok: false, errors: string[] }}
 */
function validateSurveyBody(body) {
    const errors = [];
    if (!body || typeof body !== 'object') {
        return { ok: false, errors: ['Invalid request body.'] };
    }

    const parentFirstName = String(
        body.parent_first_name ?? body.parentFirstName ?? '',
    )
        .trim()
        .replace(/\s+/g, ' ');
    const parentLastName = String(
        body.parent_last_name ?? body.parentLastName ?? '',
    )
        .trim()
        .replace(/\s+/g, ' ');

    if (!parentFirstName || !NAME_RE.test(parentFirstName)) {
        errors.push('Please enter the parent\'s first name.');
    }
    if (!parentLastName || !NAME_RE.test(parentLastName)) {
        errors.push('Please enter the parent\'s last name.');
    }

    const classLookingFor = String(
        body.class_looking_for ?? body.selectclass ?? '',
    ).trim();
    if (!CRM_CLASSES.includes(classLookingFor)) {
        errors.push('Please select a class.');
    }

    const idempotencyKey = String(body.idempotency_key ?? '').trim();
    if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
        errors.push('Invalid submission token. Please refresh and try again.');
    }

    const consent = body.consent === true || body.consent === 'true';
    if (!consent) {
        errors.push('Consent is required.');
    }

    let dial = String(body.country_code ?? '+91').trim() || '+91';
    if (dial === 'other') dial = '+';

    let mobileDigits = String(body.mobile_national ?? body.mobile ?? '')
        .replace(/\D/g, '')
        .replace(/^0+/, '');

    if (dial === '+91' && !MOBILE_IN_RE.test(mobileDigits)) {
        errors.push('Please enter a valid 10-digit Indian mobile number.');
    } else if (
        dial !== '+91' &&
        (mobileDigits.length < 6 || mobileDigits.length > 14)
    ) {
        errors.push('Please enter a valid mobile number.');
    }

    if (errors.length) return { ok: false, errors };

    const parentGuardianName = `${parentFirstName} ${parentLastName}`.trim();

    return {
        ok: true,
        data: {
            studentFirstName: parentFirstName,
            studentLastName: parentLastName,
            parentGuardianName,
            email: '',
            phone: mobileDigits,
            countryCode: dial,
            preferredCampus: 'Bangalore',
            classLookingFor,
            formType: 'Boarding Readiness Survey',
            page_url: String(body.source_page ?? '').trim(),
            idempotencyKey,
        },
    };
}

module.exports = {
    validateSurveyBody,
    CRM_CLASSES,
};