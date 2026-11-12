# QR STUDIO bilingual Blog release

Scope approved by the owner: publish the source plan in one batch, preserve existing Guide URLs, keep unsupported product topics as drafts, and use source-based print guidance without claiming a completed physical experiment.

## Editorial inventory

Each public row has a complete Vietnamese and English edition. Paths below are locale-neutral; English adds `/en`. This maps all 36 source IDs to 29 distinct public articles and four unpublished topics.

| Source ID | Destination | Action |
|---|---|---|
| P01 | `/blog/what-is-a-qr-code` | New |
| P02, S02, S03 | `/blog/how-to-create-a-qr-code` | New; `#on-mobile`, `#on-desktop` |
| P03 | `/guides/static-vs-dynamic-qr-code` | Update |
| P04 | `/guides/qr-studio-getting-started` | Update; Website-specific scope |
| P05 | `/guides/wifi-qr-code` | Update |
| P06 | `docs/content-drafts/bank-transfer-qr-code.{vi,en}.md` | Draft only |
| P07 | `/blog/create-pdf-qr-code` | New |
| P08 | `/guides/qr-code-menu-setup` | Update |
| P09 | `/blog/qr-code-business-marketing-uses` | New; exactly 15 applications |
| P10 | `/guides/qr-code-with-logo` | Update |
| P11 | `/blog/qr-code-for-business` | New |
| P12 | `/guides/print-qr-code` | Publish source-based guide |
| S01 | `/guides/qr-code-expiration` | Update |
| S04 | `/guides/qr-code-not-scanning` | Publish source-based guide |
| S05 | `docs/content-drafts/qr-code-without-sign-up.{vi,en}.md` | Draft only |
| S06 | `/blog/do-qr-codes-need-internet` | New |
| S07 | `/guides/qr-code-png-vs-svg` | Update |
| S08 | `/blog/qr-code-creation-mistakes` | New |
| S09, S21 | `/guides/google-forms-qr-code` | Update; one survey/form article |
| S10 | `/guides/google-maps-location-qr-code` | Update VI; new EN |
| S11 | `/guides/facebook-page-qr-code` | Update VI; new EN |
| S12 | `/guides/zalo-oa-qr-code` | Update VI; new EN |
| S13 | `/guides/qr-code-image-gallery` | Update |
| S14 | `/guides/office-document-qr-code` | Update VI; new EN |
| S15 | `/guides/youtube-video-qr-code` | Update |
| S16 | `/guides/qr-code-business-card` | Update |
| S17 | `docs/content-drafts/attendance-qr-code.{vi,en}.md` | Draft only |
| S18 | `docs/content-drafts/event-check-in-qr-code.{vi,en}.md` | Draft only |
| S19 | `/blog/wedding-invitation-qr-code` | New |
| S20 | `/guides/qr-code-product-packaging` | Update |
| S22 | `/blog/qr-code-color-contrast` | New |
| S23 | `/blog/qr-code-size-guide` | New |
| S24 | `/blog/check-qr-code-before-printing` | New |

Totals after release: 11 Blog posts in each language; 30 VI and 29 EN Guides; 109 sitemap URLs. Blog hubs curate the 29 selected topics into five collections; Guide hubs retain all published Guides. Google Reviews remains Vietnamese-only. Draft paths return 404 in both languages and are absent from public collections, sitemap and hreflang.

## Content and links

P01/P02 cover QR basics and type selection; P04 retains the product Website walkthrough. P07 connects document choices to PDF/Office/Forms and PDF replacement. P09 links all 15 practical use cases to their existing walkthroughs. P11 covers ownership, placements, bulk creation and reporting. P12 links design, colors, formats, dimensions and pre-print checks. Supporting articles link back contextually in both languages.

Body paragraphs use typed text/link segments and render server-side through the existing article template. No raw HTML or Markdown parser is introduced. Canonical, reciprocal language links, Article/BreadcrumbList and sitemap derive from the existing registry. Blog article breadcrumbs use Blog; Guide breadcrumbs retain Guides. Existing publication dates stay intact and updated articles receive the actual modification date.

## Evidence and boundaries

- Real local screenshots use a dedicated synthetic workspace and `qr_saas_test`. The asset fixture saves the underlying code; the PDF example uploads the bundled demo PDF. Separate Free verification checks Website/PDF save and 512 px PNG export. Pro exports validate PNG dimensions and SVG vector markup. Design checks validate the saved foreground and margin.
- The four new English translations have screenshots of the English product UI. Capture only the requested new files; retain existing evidence images.
- Editorial diagrams are built from a real QR containing `https://example.com/demo`, version 4, error correction H, 33 modules, with four modules of clear space. Their captions identify them as illustrations. The 20.5 mm example is arithmetic, not a tested minimum size.
- The product margin slider is not a module count. No default value is claimed to guarantee four modules. Final artwork may require additional blank space.
- DENSO sources cover structure, versions, error correction, module size and quiet zones. Google/Meta/Microsoft/Zalo sources cover their own sharing/access workflows. Provider actions remain separate from QR scan metrics.
- Physical print/camera experiments under T27 remain incomplete. The owner approved publication of technical, source-based P12/S04 guides without those results. No bank payment, attendance, ticketing, native check-in or account-free saved download capability is advertised.
- No new CMS, API, database schema or dependency. No additional AI schema or FAQ rich-result promise.

## Acceptance and release

Run content/locale/sitemap tests, marketing E2E with rendered body links, stable anchors, paired language controls, image/schema checks and 320/390 px layouts; then typecheck, lint and production build. Release through the existing PR/main CI and production workflow once. Record the current image/digest and Worker version before rollout. Verify all 109 sitemap URLs and selected pages/assets after rollout; submit the sitemap once and inspect a sample of new VI–EN URLs in Search Console.

Post-release day 7/30/60/90 checks concern index coverage, queries, clicks and measurable activation. They do not delay publication or guarantee indexing, ranking or AI citations. Release results and Search Console observations are recorded separately after the actual deployment.

Local acceptance on 12 November 2026: content/locale/sitemap tests passed; the complete unit/integration suite passed 907 tests (three existing skips); marketing/home E2E passed 27 tests. All 17 distinct opt-in product/capture scenarios passed, including Free Website/PDF saves and downloads, Pro exports, and saved color/margin values. The HTTP audit verified 95 marketing editions, 59 Guide URLs, 22 Blog post URLs, 73 image paths, all 109 sitemap URLs, nine expected 404s and healthy application/database responses. Mobile/desktop checks covered 320–1440 px with keyboard navigation and automated accessibility scans. Typecheck and production build passed; lint passed with the 14 existing warnings and no errors.
