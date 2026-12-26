const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

describe('site-chrome.css — side WhatsApp and mobile bar', () => {
    const css = fs.readFileSync(
        path.join(__dirname, '../css/site-chrome.css'),
        'utf8',
    );

    it('does not hide desktop side-action WhatsApp or mobile WhatsApp sticky link', () => {
        assert.doesNotMatch(
            css,
            /\.side-action-bot\.side-action-wa[\s\S]{0,120}display:\s*none/,
        );
        assert.doesNotMatch(
            css,
            /\.mobile-action-bar a\.wa\.mobile-whatsapp-section[\s\S]{0,120}display:\s*none/,
        );
    });

    it('does not hide tacs-chat-bar-btn or zoho-chat-bar-btn', () => {
        assert.doesNotMatch(
            css,
            /button\.tacs-chat-bar-btn[\s\S]{0,80}display:\s*none/,
        );
        assert.doesNotMatch(
            css,
            /button\.zoho-chat-bar-btn[\s\S]{0,80}display:\s*none/,
        );
    });
});