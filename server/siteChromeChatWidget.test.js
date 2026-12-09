const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

describe('site-chrome.css — WhatsApp hide must not remove chatbot bar', () => {
    const css = fs.readFileSync(
        path.join(__dirname, '../css/site-chrome.css'),
        'utf8',
    );

    it('hides desktop side-action WhatsApp and mobile WhatsApp sticky link', () => {
        assert.match(css, /\.side-action-bot\.side-action-wa/);
        assert.match(css, /\.mobile-action-bar a\.wa\.mobile-whatsapp-section/);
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