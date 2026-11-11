# QR STUDIO: video, social, documents and export guides

Publication date: 11 November 2026. Scope approved: four Vietnamese guides, with English editions for YouTube and PNG/SVG. Publish together through the existing production workflow after CI.

## Search intent and ownership

| Priority | Primary Vietnamese query | Supporting intent | Route | Editions |
| --- | --- | --- | --- | --- |
| 1 | tạo mã QR video YouTube | playlist, start time, viewing access | `/guides/youtube-video-qr-code` | VI, EN |
| 2 | tạo mã QR Fanpage Facebook | shop Page link, recipient access, scan vs follow | `/guides/facebook-page-qr-code` | VI |
| 3 | tạo mã QR cho file Word Excel PowerPoint | share a document through OneDrive, view vs edit, PDF alternative | `/guides/office-document-qr-code` | VI |
| 4 | mã QR PNG hay SVG | choose a file format, download, plan permissions | `/guides/qr-code-png-vs-svg` | VI, EN |

English targets: “YouTube video QR code”, “YouTube playlist QR code” and “QR code PNG vs SVG”. Search results checked on 10 November indicate tool/how-to intent; these priorities are editorial decisions based on product fit and the approved batch, without verified keyword volume or difficulty scores.

Office covers sharing a document. The existing Bulk CSV guide continues to own creating many QR codes from spreadsheet rows. Export format selection does not replace the unpublished physical print/scanning guides. YouTube and Facebook destination actions remain distinct from QR redirect events.

## Editorial and integration checks

Each edition includes a direct opening answer, unique SEO title and description, six H2 sections, practical steps, demo examples, common errors, CTAs and official sources. The existing article template supplies Article, BreadcrumbList, canonical and locale alternates.

Six 1440×960 PNG screenshots come from the actual local product and a dedicated synthetic Pro workspace. Demo placeholders are identified in captions. The capture fixture saves all six QR records and cleans up its workspace and files. For both export editions, the fixture downloads PNG and SVG from the saved code and verifies PNG signature/dimensions and SVG vector markup. The YouTube URL test verifies that `v` and `t` survive the creation request.

The Guides hub grows from 24 to 28 VI topics and from 21 to 23 EN topics. The combined registry contains 51 guide editions, 63 marketing content editions and 77 sitemap URLs. The new Facebook and Office EN paths return 404, have no English hub entry and are absent from sitemap and hreflang. New inbound links come from the existing getting-started, packaging, link-list and Drive articles in the appropriate language.

No new dependency, content system, API, database schema or UI component is introduced.

## Primary sources and product evidence

- [YouTube: share videos](https://support.google.com/youtube/answer/57741), [desktop playlists](https://support.google.com/youtube/answer/57793?hl=en-GB&co=GENIE.Platform%3DDesktop), [video privacy](https://support.google.com/youtube/answer/157177).
- [Meta: Page country and age restrictions](https://www.facebook.com/help/778445532225441). The official help article was read in the owned browser session; anonymous web retrieval returned a login/block page. No customer Page settings were changed.
- [Microsoft: OneDrive sharing](https://support.microsoft.com/en-us/onedrive/share-files-and-folders-in-microsoft-onedrive), [sharing without sign-in](https://support.microsoft.com/en-us/word/share-access-to-a-file-with-no-sign-in-necessary).
- [MDN: image formats](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types), [raster images within SVG](https://developer.mozilla.org/en-US/docs/Web/SVG/Tutorials/SVG_from_scratch/Other_content_in_SVG).
- Product evidence: `packages/billing-core/src/plans.ts`, `apps/web/lib/qr-renderer.ts`, the existing Website wizard and the opt-in `qr-studio-guide-assets.spec.ts` capture fixture. Free supports PNG/JPEG through 512 px; Pro/Premium support the documented formats and size choices. PDF upload remains a PDF-only workflow.

Provider instructions are paraphrased and tied to their official documents. Screenshots and end-to-end checks demonstrate QR STUDIO. This batch does not claim that demo YouTube/Facebook/OneDrive URLs are live resources, that provider permissions were tested using customer accounts, or that physical print/camera performance was certified.

## Release verification

Required checks: content, locale, sitemap and renderer unit tests; typecheck, lint and production build; marketing/homepage browser tests including 320 px layouts, keyboard tables and language menus; all six capture cases. Verify all 63 marketing editions, 51 guide URLs, 43 guide images, five unsupported English paths, both hubs, sitemap and health again on production after rollout.

Local acceptance completed: 29 focused unit tests, six real capture/export cases, 16 homepage cases and ten marketing cases passed. Typecheck and production build passed; lint has zero errors and 14 existing warnings. HTTP verification confirmed all expected counts and health. The mobile check exposed an overflowing Facebook example URL; the shared content section now wraps long strings, and all guide editions pass the 320 px regression check. Desktop/mobile preview checks found no page errors or failed Next.js assets.

Use the current running image and Worker version as the rollback baseline immediately before release. Publish only the exact main SHA with successful push CI. Record final CI, release identifiers and production checks in the release evidence artifact.

The previously recorded GSC baseline (28 days, 11 October–7 November) remains 35 impressions, five clicks and no verified organic activation attribution. New articles have no prepublication performance baseline. Measure their actual impressions, clicks and available conversions after publication; do not infer indexing from sitemap availability.
