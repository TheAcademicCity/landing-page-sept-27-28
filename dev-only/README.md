# Dev-only assets (not served in production)

Files in this folder must **not** be published. The Express app returns **404** for `/dev-only/*`.

## Consent popup preview

1. Copy `consent-popup-preview.html.example` to `consent-popup-preview.html` in this folder (the copy is listed in `.gitignore`).
2. Adjust paths (`../js/`, `../css/`) and open via a local static server.

Do **not** place `consent-popup-preview.html` at the repository root — git-based deploys would publish it.