/**
 * Maps enquiry/survey/partial bodies to Zoho landingpagecreatelead params.
 */

function buildZohoLeadPayload(body, req) {
    const {
        studentFirstName,
        studentLastName,
        parentGuardianName,
        parentName,
        email,
        phone,
        preferredCampus,
        classLookingFor,
        questions,
        childAge,
        visitDate,
        selectedReasons,
        formType,
        omitFormType,
        utm_source,
        utm_medium,
        utm_campaign,
        adgroup,
        utm_term,
        utm_content,
        utm_device,
        A,
        G,
        HI,
        currentURL,
        countryCode,
    } = body;

    const params = {
        First_Name: studentFirstName || '',
        Last_Name: studentLastName || '',
        Parent_Guardian_Name: parentGuardianName || parentName || '',
        Email: email || '',
        Country_Code: countryCode || '',
        Mobile: phone || '',
        Preferred_Campus: preferredCampus || 'Not Specified',
        Class_Looking_For: classLookingFor || '',
        Child_Age: childAge || '',
        Visit_Date: visitDate || '',
        Selected_Reasons: selectedReasons
            ? Array.isArray(selectedReasons)
                ? selectedReasons.join(', ')
                : selectedReasons
            : '',
        Lead_stage1: 'Untouched',
        Lead_Sub_Stage: 'New Lead',
        Lead_Super_Sub_Stage: 'NA',
        Lead_Source_Category: 'Digital Marketing',
        Lead_Source: utm_source || 'Direct',
        Lead_Sub_Source: utm_medium || 'NA',
        Lead_Super_Sub_Source: utm_campaign || 'NA',
        URL: currentURL || (req && req.headers && req.headers.referer) || 'Unknown',
        UTM_Source: utm_source || '',
        UTM_Medium: utm_medium || '',
        Ad_Group: adgroup || '',
        UTM_Device: utm_device || '',
        UTM_Term: utm_term || '',
        UTM_Content: utm_content || '',
        UTM_Age_Group: A || '',
        UTM_Gender_Group: G || '',
        House_Hold_Income_Group: HI || '',
        Questions: questions || '',
    };

    if (!omitFormType) {
        params.Form_Type = formType || 'General Inquiry';
    }

    return { params };
}

module.exports = { buildZohoLeadPayload };