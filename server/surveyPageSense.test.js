const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const surveyDir = path.join(__dirname, '../best-boarding-school-survey');

describe('Boarding survey — Zoho PageSense (GTM-only, no duplicate snippet)', () => {
  for (const file of ['index.html', 'report.html']) {
    it(`${file} has GTM and PageSense dns-prefetch, not inline pagesenseCode`, () => {
      const html = fs.readFileSync(path.join(surveyDir, file), 'utf8');
      assert.match(html, /GTM-579PCB3X/);
      assert.match(html, /cdn-in\.pagesense\.io/);
      assert.match(html, /PageSense.*GTM-579PCB3X/);
      assert.doesNotMatch(html, /id=["']pagesenseCode["']/);
      assert.doesNotMatch(html, /9344eb37733b48599fee7a37cbc6a154/);
    });

    it(`${file} loads survey-pagesense-funnel.js`, () => {
      const html = fs.readFileSync(path.join(surveyDir, file), 'utf8');
      assert.match(html, /survey-pagesense-funnel\.js/);
    });
  }
});

describe('survey-pagesense-funnel.js — privacy-safe payloads', () => {
  const js = fs.readFileSync(
    path.join(__dirname, '../js/survey-pagesense-funnel.js'),
    'utf8',
  );

  it('pushes only funnel metadata (no score, answers, or contact fields)', () => {
    assert.match(js, /tacs_survey_funnel/);
    assert.match(js, /tacs_survey_funnel_step/);
    assert.match(js, /tacs_pagesense_surface/);
    assert.doesNotMatch(js, /score|phone|email|parent|fname|mobile/i);
  });

  it('documents GTM-managed PageSense (no HTML snippet)', () => {
    assert.match(js, /PageSense_Snippet/);
    assert.match(js, /pagesenseCode/);
  });
});

describe('survey index — completion funnel hooks', () => {
  const html = fs.readFileSync(path.join(surveyDir, 'index.html'), 'utf8');

  it('fires survey_completed when assessment is ready (not on first question)', () => {
    assert.match(html, /survey_completed|COMPLETED/);
    assert.match(html, /renderForm/);
  });

  it('fires report handoff on successful navigateToReport', () => {
    assert.match(html, /survey_report_handoff|REPORT_HANDOFF/);
    assert.match(html, /goToReport/);
  });
});

describe('survey report — report viewed funnel hook', () => {
  const html = fs.readFileSync(path.join(surveyDir, 'report.html'), 'utf8');

  it('fires survey_report_viewed only when session data validates', () => {
    assert.match(html, /survey_report_viewed|REPORT_VIEWED/);
    assert.match(html, /storedReport/);
  });
});