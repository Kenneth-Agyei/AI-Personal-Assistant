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
- Variants: property-value pairs (e.g., `Button/Primary/Small`)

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
- Command interface: palette, search results
- Voice input: recording controls, waveform
- Charts and data visualization

## Design Tokens
- Colors: primary, secondary, semantic, neutral
- Typography: families, sizes, weights, line heights
- Spacing: base unit and scale
- Shadows/elevation
- Border radii
- Motion/duration
- Breakpoints
- Z-index layers
- Icon sizes and styles

## Prototype/User-Flow Organization
- Map major user flows
- Connect frames with interactions
- Annotate decision points
- Include error/empty/loading states in flows
- Document all 10 key user flows

## Developer Handoff Principles
- Clear component specs
- Token references instead of hardcoded values
- Interaction notes for complex behaviors
- Accessibility annotations
- Responsive behavior notes
- AI interaction patterns documented
- Exportable assets defined

## Accessibility Considerations
- Minimum touch target sizes (44x44pt mobile, 24x24px desktop)
- Color contrast ratios (WCAG AA minimum)
- Focus management indicators
- Screen reader annotations for dynamic content
- Reduced motion support
- Keyboard navigation flow documentation
- ARIA labels for interactive elements
- Semantic structure annotations

## Responsive Behavior
- Breakpoint-specific frame variants
- Layout shift documentation
- Navigation transformation notes
- Typography scaling rules
- Component behavior changes per breakpoint
- Touch vs mouse interaction differences
- Safe area insets for mobile
