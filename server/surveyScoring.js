/**
 * Boarding Readiness Survey scoring — must stay in sync with
 * best-boarding-school-survey/index.html computeResult().
 */

const CHILD_SCORES = {
    excited: 35,
    curious: 28,
    not_discussed: 20,
    nervous: 14,
};

const PARENT_SCORES = {
    ready: 30,
    open: 25,
    unsure: 15,
    not_ready: 8,
};

/**
 * @param {Record<string, string>} answers
 */
function computeSurveyResult(answers) {
    const a = answers || {};
    const score =
        18 +
        14 +
        (CHILD_SCORES[a.child] || 20) +
        (PARENT_SCORES[a.parent] || 15);
    const band = score >= 85 ? 'strong' : score >= 68 ? 'good' : 'explore';
    const readyParent = a.parent === 'ready' || a.parent === 'open';
    let status;
    let action;
    if (a.fee === 'beyond') {
        status = 'OUT_OF_BUDGET';
        action = 'Send fee guide on WhatsApp. No phone call.';
    } else if (
        a.timeline === 'later' ||
        a.timeline === 'researching' ||
        a.parent === 'not_ready'
    ) {
        status = 'NURTURE';
        action = 'WhatsApp nurture sequence. Call only on request.';
    } else if (readyParent && a.fee === 'instalments') {
        status = 'FINANCE';
        action =
            'Share 3-term / 4-term (Flex) fee breakup, then invite to campus visit.';
    } else if (
        a.parent === 'unsure' ||
        a.child === 'nervous' ||
        a.child === 'not_discussed'
    ) {
        status = 'CONSULTATIVE';
        action =
            'Send campus video and parent testimonial, then invite family to visit.';
    } else {
        status = 'HOT';
        action = 'Call within 15 minutes. Pitch a campus visit.';
    }
    return { score, band, status, action };
}

module.exports = { computeSurveyResult, CHILD_SCORES, PARENT_SCORES };