# Figma Implementation Guide

## Recommended Figma Page Structure
01 — Foundations
02 — App Shell
03 — Command Center
04 — AI Assistant
05 — Productivity
06 — Memory
07 — Missions & Automations
08 — Agents
09 — Files & Research
10 — Learning
11 — Developer
12 — Finance
13 — Settings
14 — Mobile
15 — Components
16 — User Flows

## Naming Conventions
- Pages: numeric prefix + descriptive name
- Frames: kebab-case, descriptive
- Components: PascalCase, prefixed by type
- Variants: property-value pairs
- Annotations: clear, concise

## Frame Naming
- Use consistent prefixes: `desktop/`, `mobile/`, `component/`
- Include state in frame name where relevant
- Group by feature area

## Component Naming
- Base components: `Button/Primary`, `Input/Text`
- Composite components: `Card/Task`, `Message/AI`
- States: `Hover`, `Pressed`, `Disabled`, `Loading`, `Error`
- Sizes: `Small`, `Medium`, `Large`

## Desktop/Mobile Organization
- Separate pages or frames for desktop and mobile
- Shared components in `15 — Components`
- Responsive variants documented in `14 — Mobile`

## Wireframe → High-Fidelity Design Workflow
1. Start with wireframe frames from this spec
2. Add layout and spacing using design system tokens
3. Apply typography and color
4. Add interactive components
5. Create prototypes for key flows
6. Annotate states and behaviors
7. Developer handoff

## Reusable Components
- Navigation elements
- Data display: tables, cards, lists
- Inputs and forms
- Feedback: toasts, modals, skeletons
- AI-specific: message bubbles, tool cards, streaming indicators
- Status: badges, progress, empty states

## Design Tokens
- Colors: primary, secondary, semantic, neutral
- Typography: families, sizes, weights, line heights
- Spacing: base unit and scale
- Shadows/elevation
- Border radii
- Motion/duration
- Breakpoints

## Prototype/User-Flow Organization
- Map major user flows
- Connect frames with interactions
- Annotate decision points
- Include error/empty/loading states in flows

## Developer Handoff Principles
- Clear component specs
- Token references instead of hardcoded values
- Interaction notes for complex behaviors
- Accessibility annotations
- Responsive behavior notes
- AI interaction patterns documented
- Exportable assets defined
