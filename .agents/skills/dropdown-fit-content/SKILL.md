---
name: dropdown-fit-content
description: Keep dropdown, select, menu, submenu, and combobox option popups sized to their content in QR-stu.com. Use whenever creating or modifying a choice menu or investigating clipped, wrapped, or unnecessarily wide options.
---

# Dropdown Fit Content

User instructions and repository conventions take precedence over this skill.

## Implementation

1. Inspect the shared primitive and all callers before editing. Fix the shared primitive when the behavior should apply everywhere.
2. For option-only popups, use intrinsic content width (`w-max`) instead of copying the trigger width or applying a fixed `w-*` class.
3. Cap the popup to the positioning library's available viewport width (`max-w-(--available-width)`) and keep its existing vertical overflow behavior.
4. Apply the same sizing rule to submenus. Remove caller-level fixed widths that override the shared rule.
5. Keep fixed widths only for dropdown panels whose internal layout needs one, such as search inputs, forms, or notification panels.
6. Do not add JavaScript measurement or a dependency when CSS and the existing positioning primitive are sufficient.
7. Native `<select>` popups are browser-controlled. Avoid forcing a fixed control width; do not replace them solely to control the native popup.

## Verification

- Open a menu whose longest option is wider than its trigger and confirm the popup fits that option.
- Confirm the popup stays inside the viewport at narrow widths and creates no horizontal page overflow.
- Check submenu positioning and keyboard/focus behavior remain intact.
- Run focused component tests, typecheck, and lint when the touched files support them.

## Current shared implementation

`apps/web/components/ui/dropdown-menu.tsx` is the source of truth for `DropdownMenuContent` and `DropdownMenuSubContent`.
