# React Bits selection for Xchange

The existing application uses React 18.3, TypeScript, Vite and Tailwind 3.
The shared CSS and components remain the source of layout and application state.
The public routes and workspace routes share buttons, cards and dialogs.

| Component | Official documentation | Use | Dependencies and compatibility |
| --- | --- | --- | --- |
| Target Cursor | https://reactbits.dev/animations/target-cursor | Previous fine-pointer targeting effect, retained in vendor sources | Registry declares React DOM 19; source uses createPortal, available in React 18. Replaced at runtime by Text Cursor to keep one cursor effect active. |
| Text Cursor | https://reactbits.dev/text-animations/text-cursor | Global emerald square trail on fine pointers | TypeScript/CSS, no extra dependencies. Window pointer listeners and a non-interactive fixed layer let the trail follow the page without intercepting controls. Native cursor remains visible. |
| Glide Select | https://reactbits.dev/components/glide-select | Shared form and filter dropdowns | TypeScript/CSS adapted to existing Lucide icons. The menu is portaled to avoid clipping in dialogs and supports keyboard navigation, scrolling and reduced motion. Native form values remain available. |
| Click Spark | https://reactbits.dev/animations/click-spark | Small bursts around landing calls to action | TypeScript/CSS source, no added packages. |
| Gradient Text | https://reactbits.dev/text-animations/gradient-text | Highlight the landing headline | TypeScript/CSS source, no added packages. |
| Spotlight Card | https://reactbits.dev/components/spotlight-card | Player cards in search and matches | TypeScript/CSS source, no added packages. Restrict pointer effects to fine pointers. |
| Fade Content | https://reactbits.dev/animations/fade-content | Reference for once-only landing reveals | Official source requires GSAP and ScrollTrigger. Use a local IntersectionObserver reveal for this limited use. |

The source registry and documentation were inspected through TinyFish. The
React Bits source is licensed under MIT + Commons Clause. See the included
license. Target Cursor and the selected sources are adapted to Xchange's
palette and accessibility preferences.

Specular Button was rejected because its current source uses WebGL. Tilted
Card's image-focused API would require changing functional student cards.
Existing navigation remains in place. Glide Select is connected to the original
native form values and change handlers through `src/ui/AppSelect.tsx`.

## Project audit and integration

`src/App.tsx` owns the pathname router, public navigation, workspace layout,
booking dialog and page composition. `src/components.tsx` supplies shared cards,
buttons, dialogs, progress bars and calendars. `src/index.css` and
`src/world-theme.css` define the existing visual system. Authentication is
handled by `src/auth`, and application data and actions remain in `src/lib` and
`src/services`. The animation layer does not change these services or schemas.

The landing page receives the gradient headline, CTA sparks, background drift,
once-only reveals and account dialogs. Shared components provide focus-managed
dialogs, progress transitions and pointer-only player spotlights. Workspace
styles cover dashboard cards, notifications, match scores, booking confirmation,
calendar selections, pods, doubts, rankings and wallet transactions. Existing
native selects retain their browser-provided menus and keyboard behavior.

The source variants are TypeScript with CSS. The official registry's React DOM
19 declaration for Target Cursor is not installed. Its portal API is available
in the project's React DOM 18. The included source license governs reuse.
No packages or database migrations were added.

## Verification limits

The TypeScript check, production build and existing authentication tests pass.
The local preview was unavailable to the in-app browser, so visual verification
of the integrated UI at different viewport sizes remains outstanding. The
production build reports a chunk-size warning. Repository-wide lint still
reports existing unused variables and hook warnings outside the new motion code.
