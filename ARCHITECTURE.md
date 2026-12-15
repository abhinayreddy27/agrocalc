# Architecture

Cloudflare Pages serves a classic-script frontend with two HTML pages and routes API traffic through TypeScript Pages Functions. The main application loads modules in HTML order and shares state through browser globals. The optional Vite output copies classic scripts as assets. Netlify functions are a second runtime with separate data and authentication integrations.

Calculator routing lives in `openTool` and `renderToolContent` in `public/app.js`. The shell layers search, categories and result actions on top. Future calculation extraction should use pure functions behind existing entry points, one domain at a time, with calculator ID and stored data compatibility tests.

Cache Storage handles static PWA assets. IndexedDB and localStorage support browser-local records, preferences and saved data. Confirm schema and migration behavior before changing any storage key.

