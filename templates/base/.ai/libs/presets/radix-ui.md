# radix-ui

**Role:** accessible UI primitives (dialog, menu, popover, tabs, slot, ...) behind the shadcn components. Installed by `npx shadcn@latest add`; one package for all primitives, tree-shaken at build.
**Version:** <verify against installed docs>

## Where it lives
- Only the generated shadcn primitives in `components/ui/` import `radix-ui`. Features import those primitives, never `radix-ui` directly.
- No adapter module: shadcn's `components/ui/` files are the adapter (UI primitive exception in `README.md`).

## Conventions
- Add primitives with `npx shadcn@latest add <name>`; do not hand-write Radix wrappers.
- Do not edit files in `components/ui/` for feature needs: wrap them in the feature (`frontend.md`).
- Keep Radix's focus management and ARIA: no `onOpenAutoFocus` / `onCloseAutoFocus` overrides without a reason in the module spec.
- Forbidden: a second primitive library for the same role (Headless UI, Ark, React Aria) next to it.

## Testing
Test behaviour through the feature component (role queries, keyboard). Browser-only behaviour (focus traps, portals) belongs in e2e.
