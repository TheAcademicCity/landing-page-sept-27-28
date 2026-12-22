const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

describe('production deploy exclusions (git pull)', () => {
    it('root consent-popup-preview.html must not exist (use dev-only copy)', () => {
        assert.equal(
            fs.existsSync(path.join(root, 'consent-popup-preview.html')),
            false,
        );
    });

    it('.gitignore excludes preview artefacts and server/.env', () => {
        const gi = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
        assert.match(gi, /consent-popup-preview\.html/);
        assert.match(gi, /dev-only\/consent-popup-preview\.html/);
        assert.match(gi, /server\/\.env/);
    });

    it('no production landing page links to consent-popup-preview', () => {
        const surfaces = [
            'index.html',
            'best-boarding-school-india-v1/index.html',
            'best-boarding-school-survey/report.html',
        ];
        for (const rel of surfaces) {
            const html = fs.readFileSync(path.join(root, rel), 'utf8');
            assert.doesNotMatch(html, /consent-popup-preview/);
        }
    });

    const visitorCountrySurfaces = [
        'index.html',
        'best-boarding-school-india-v1/index.html',
        'best-boarding-school-india-v1-fb/index.html',
        'best-boarding-school-india-fb/index.html',
        'best-boarding-school-sship/index.html',
        'best-boarding-school-survey/report.html',
    ];

    for (const rel of visitorCountrySurfaces) {
        it(`${rel} has DB-IP attribution footer link`, () => {
            const html = fs.readFileSync(path.join(root, rel), 'utf8');
            assert.match(html, /https:\/\/db-ip\.com/);
            assert.match(html, /IP Geolocation by DB-IP/);
        });
    }

    const thankYouPaths = [
        'thank-you.html',
        'best-boarding-school-india-v1/thank-you.html',
        'best-boarding-school-india-v1-fb/thank-you.html',
        'best-boarding-school-india-fb/thank-you.html',
        'best-boarding-school-sship/thank-you.html',
        'best-boarding-school-survey/thank-you.html',
    ];

    for (const rel of thankYouPaths) {
        it(`${rel} links to /privacy-policy.html`, () => {
            const html = fs.readFileSync(path.join(root, rel), 'utf8');
            assert.match(html, /href="\/best-boarding-school-india\/privacy-policy\.html"/);
        });
    }
});