---
status: draft
topic: S17
locale: en
seoTitle: "Attendance QR codes: workflow and limits | QR STUDIO"
description: "Use a QR to open an external form while keeping scans, accepted responses, identity and verified attendance separate."
---

# Attendance QR codes: what is needed beyond the image?

A QR code can open an external form or attendance service. A scan alone does not establish physical presence, identity or a single unique record. QR STUDIO currently has no dedicated attendance system, participant verification or duplicate-attendance prevention.

## Decide what you need to record

Separate advance registration, self-reported attendance and a staff-verified presence check. They require different data and permissions. Collect only necessary personal fields, explain their purpose and assign access to the resulting list.

## If you use an external form

1. Create the form in the organization's selected system, identifying the event, date and collection purpose.
2. Check respondent access, sign-in requirements and the response window in that system.
3. Copy the respondent link and try it without your editor account.
4. Create a Website QR pointing to the link through the existing workflow.
5. Verify accepted responses in the destination system and how staff will reconcile the list.

This opens a form; it does not turn it into proof of presence. Someone may forward the link to another location. Duplicate responses may remain possible depending on configuration and the operating process.

## Report what each system actually measures

| Data | Supported interpretation |
|---|---|
| QR scans | Activity through the code's managed link |
| Form responses | Submissions accepted by the destination |
| People present | Requires the organization's appropriate verification process |

Do not turn scan counts into attendance totals. Verify identity, limits and export capabilities in the selected form service before promising them.

## Common operating failures

A closed form or internal-only access can prevent submissions. An editor link may expose access or open the wrong screen. Without an assigned reviewer, self-reported responses may be mistaken for verified attendance. Plan an exception process for people without a working connection or suitable device.

## Related guides and publication conditions

For a survey or registration task, follow the [Google Forms guide](/en/guides/google-forms-qr-code) or [event registration guide](/en/guides/qr-code-event-registration). A public attendance article requires a defined destination, verification process and test evidence. It must not link to a nonexistent attendance tool.

## Sources

- [Google Forms: publish and share a form](https://support.google.com/docs/answer/2839588?hl=en).
- QR STUDIO limitations were compared with existing content types and reports. No dedicated attendance workflow has been tested.
