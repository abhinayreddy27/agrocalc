# Design system

Current implementation uses [tokens.css](public/css/tokens.css) and [style.css](public/style.css). The shell already contains a responsive sidebar, bottom navigation, category cards, calculator search, favorites, quick tools, and reusable calculator sections.

The redesign target uses forest #064E3B, emerald #10B981, cream #F7F8F2, white #FFFFFF and dark #090F1C. Use Plus Jakarta Sans and Noto Sans Telugu with system fallbacks. Keep labels, input units and result breakdown adjacent. Date and source belong alongside the quote. Validate contrast with the actual foreground and background pair, including all supported alternate themes.

The [workspace layer](public/css/workspace.css) now provides the shared light, dark, AMOLED and sunlight surfaces. The home workspace puts the keypad beside a list of popular tools on desktop and stacks them on mobile. The navigation uses SVG icons, visible focus indicators, a keyboard skip link and mobile safe-area padding. The same surface styles are applied to calculator output, farm and market cards, drawers, settings and the bullion page.

Settings now opens an appearance-first drawer with selected-state announcements, a keyboard-reachable backup picker and focus restored to the opener when closed. Staff tools have a distinct heading, session loading feedback, a compact labelled sign-in form and an explicit unavailable state. The staff dashboard links to the existing public feedback form.

History, favorites and many calculator forms still use the existing interaction patterns with shared styling. Signed-in staff tools retain their existing feature panels. Full interaction and component accessibility audits remain open.

## Signature RC2

The homepage now starts with one search field in an illustrated hero, followed by a compact shortcut list and category grid. The same input moves to the toolbar on calculator and platform views, preserving its bindings. The desktop sidebar is the primary navigation. Mobile offers Home, Keypad, Calculators, My Farm and More. Market links remain in the workspace and service sections. The default homepage no longer opens on a large keypad.

The [original SVG mark](public/icons/signature.svg) combines a field contour with an A. The [hero artwork](public/images/signature-fields.svg) uses the same contour geometry. [Signature styles](public/css/signature.css) use warm paper and restrained forest accents, with dark, AMOLED and sunlight surfaces. The dedicated keypad exposes Normal and Scientific tabs with a live result announcement. The existing form engines, calculator IDs and stored records remain intact.

# Local design update

AgroCalc uses the existing original logo from `public/icons/logo.png`. Its Git blob is identical to the original backup `de4315b`.

| Area | Previous local layout | Redesigned layout |
| --- | --- | --- |
| Homepage | Dark illustration banner with discovery sections beneath | Light search workspace paired with a farm-services panel, followed by a full-width six-tool shelf and category grid |
| Navigation | Light desktop rail with small active markers | Spruce desktop navigation, lime active states and the original logo on the rail and mobile header |
| Calculators | Mixed result and form components | Shared bordered input and result panels, readable numeric output, standard form controls and preserved precision |
| Farm and staff | Ledger summary and basic account tabs | Searchable farm ledger, crop totals and outstanding principal. Staff screens add live configuration status and activity history from SQLite |
| Public SEO library | Basic link cards | Branded static pages with the same accessible links, guide content and canonical URLs |

`studio.css` defines the color roles, surfaces, focus states, form fields, navigation, result panels and responsive spacing across Light, Dark, AMOLED and Sunlight. The package includes before-and-after screenshots from equivalent routes and viewport widths.
