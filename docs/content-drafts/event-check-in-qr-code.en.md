---
status: draft
topic: S18
locale: en
seoTitle: "Event check-in QR vs registration QR | QR STUDIO"
description: "Distinguish a registration form link from a ticket identifier used for admission. QR STUDIO has no dedicated ticketing or check-in system."
---

# Event check-in QR codes: registration and admission are different tasks

A registration QR opens a form so a guest can submit details. In an event system, a check-in QR may be an identifier that staff validate before updating admission status. QR STUDIO currently supports Website QR codes for external forms; it does not provide dedicated ticket sales, ticket validation or check-in confirmation.

## Define the requirement before choosing a tool

A form and its link may be sufficient for collecting registrations. For unique tickets, duplicate-use controls, staff permissions or offline operation, select an event service with documentation and evidence for those requirements. A different QR image for every person is not, by itself, a ticket validation system.

## The supported registration workflow

1. Prepare a form in the selected service and obtain its respondent link.
2. Check access permissions and the organizer's information-handling notice.
3. Create and save a Website QR in QR STUDIO, then download a format supported by the plan.
4. Label it Scan to register, try it on mobile and confirm accepted responses in the form service.
5. Leave admission verification to the selected system and responsible staff.

Do not label a form-opening page as a ticket or a completed check-in. A scan does not prove a submitted form or a guest's arrival.

## What should an external check-in service establish?

- Who can create, revoke and scan a ticket?
- What happens when a ticket is shared or scanned again?
- How do staff verify a guest's identity?
- What is the exception process for an offline device or unreadable symbol?
- Which report records timestamps and statuses for reconciliation?

These answers belong to the event service; they cannot be inferred from QR STUDIO scan reporting.

## Common mistakes

Reusing a public code as a personal ticket creates the wrong expectation. Counting scans as admissions produces an unsupported total. Encoding personal information directly may expose it to unintended recipients. Use identifiers and access controls according to the selected event system's design.

## A workflow available now

Read [creating an event registration QR](/en/guides/qr-code-event-registration). This check-in draft requires a defined external service, sources and a tested process before publication. It must not advertise a ticketing or check-in tool that QR STUDIO does not have.

## Sources

- [Google Forms: share forms with respondents](https://support.google.com/docs/answer/2839588?hl=en).
- Add the chosen check-in provider's official documentation before publication. No ticket admission workflow was tested in this release.
