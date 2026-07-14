# Product

## Register

product

## Users

Emergency doctors, nurses, and coordinators use the system during active shifts to scan department activity, understand patient flow, and reach operational workflows quickly.

## Product Purpose

This is a Vue 3 modernization of an emergency department management system. It should preserve the clinical information architecture of the legacy Vue 2 application while moving shared component behavior into framework-neutral Web Components.

## Brand Personality

Calm, precise, credible. The interface should feel composed and operationally serious without inheriting the crowded look of a legacy admin template.

## Anti-references

Avoid equal-weight card walls, decorative gradients, noisy chart colors, tiny labels, excessive borders, and marketing-style decoration that obscures clinical decisions.

## Design Principles

- Show the next operational decision before exposing secondary detail.
- Preserve the legacy emergency-system palette where it carries meaning: orange for attention, teal for flow, and restrained neutrals for structure.
- Keep shared behavior and styling in Lit Web Components so the Vue 3 host does not drift from the shared component contract.
- Use space, grouping, and explicit labels so status is never communicated by color alone.
- Keep desktop scanning dense enough for a workstation while allowing narrow screens to reflow without horizontal overflow.

## Accessibility & Inclusion

Target WCAG AA contrast for text and controls. Do not use color as the only signal for status or patient category. Preserve keyboard-visible focus states, use semantic labels, and respect reduced-motion preferences. The primary layout targets desktop clinical workstations while remaining usable on narrower screens.
