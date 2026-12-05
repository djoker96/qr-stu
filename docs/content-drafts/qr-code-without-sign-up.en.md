---
status: draft
topic: S05
locale: en
seoTitle: "QR codes without sign-up: what QR STUDIO supports"
description: "Understand the difference between a guest preview and a saved QR code. QR STUDIO requires an account and workspace to save and download."
---

# Can you create a QR code without signing up to QR STUDIO?

You can try content entry and preview a design in the QR STUDIO homepage creator. Saving a code to a workspace and downloading the created code require signing up or signing in. QR STUDIO should therefore not be advertised as a complete QR download tool without an account.

## A preview differs from a saved code

A preview helps you choose a type and inspect a design in your browser. A saved dynamic code has its own managed record, destination and status. Using a screenshot of an unsaved preview can test different data from the managed code intended for distribution.

## The current workflow

1. Open the homepage creator, select a type and enter demo content or a public URL.
2. Review the design preview.
3. Sign up or sign in when you need to save.
4. Complete creation in your workspace, wait for success and download a format supported by your plan.
5. Check the downloaded file and the destination recipients actually reach.

After returning from sign-in, review the content again before creation. A visible preview is not confirmation that a record has been saved.

## What does a Free account include?

Free is a limited account plan, not access to every content type or export format. It currently supports Website, PDF and Link List content, PNG/JPEG exports up to 512 px, and the code and scan allowances shown on [Pricing](/en/pricing). Check the published configuration at the time of use.

## Mistakes to avoid

- Closing the page before successful creation while assuming the code is in your workspace.
- Using an unsaved preview for a campaign that needs destination updates and reports.
- Promising no sign-up while the actual instructions include account creation.
- Entering an administrative URL or sensitive data into a public code for convenience.

## A useful next step

Follow the [phone and desktop QR workflow](/en/blog/how-to-create-a-qr-code) or the [Website link walkthrough](/en/guides/qr-studio-getting-started). This draft should become a separate public article only if it offers a distinct purpose while accurately retaining the account requirement.

## Sources

- The product's plan configuration in `packages/billing-core/src/plans.ts`, confirmation flow and saved-code download controls.
- [QR STUDIO Pricing](https://qr-stu.com/en/pricing). General descriptions of static QR codes do not establish how QR STUDIO saves or exports a code.
