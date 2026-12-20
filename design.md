# Design: Sindhu's Mathswiz Classes

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: playful (warm and friendly, the owner's words)
- Shape of the first page: Workbench (public home); every signed-in screen is an app screen
- Theme: Hum, cut paper: warm paper, ink, card-stock controls, one yellow
- Axes: light/rounded-sans/chromatic-yellow · posture: full-palette on the public site, restrained in the app
- Brand that stays: the logo (`/logo.png`) and the name "Sindhu's Mathswiz Classes"

## Tokens
Public site: `frontend/src/app/public-site.css`, scoped to `.hm[data-theme="hum"]`. App: `frontend/src/app/globals.css`.
```css
:root {
  --color-paper: oklch(97% 0.012 95);  --color-paper-2: oklch(94.5% 0.018 95);  --color-card: oklch(98.8% 0.007 95);
  --color-ink: oklch(20% 0.014 255);  --color-ink-2: oklch(29% 0.014 255);  --color-muted: oklch(45% 0.014 255);  --color-rule: oklch(87% 0.016 95);
  --color-accent: oklch(87% 0.175 96);  --color-accent-ink: oklch(20% 0.014 255);  --color-accent-2: oklch(50% 0.17 250);  --color-focus: oklch(50% 0.17 250);
  --font-display: Fredoka 600;  --font-body: Nunito 500 / 700 / 800 (both self-hosted via next/font);
  --radius-card: 24px;  --radius-control: 14px;  --radius-pill: 999px;
}
```

## App (student, teacher, parent, admin)
- In `globals.css`, Tailwind's slate and gray scales are Hum's neutrals, and indigo, violet, purple and blue are one Hum blue. So `bg-slate-50` is paper, `text-slate-900` is ink, `indigo-600` is the link and selection blue. Emerald, amber, rose and red stay status colours only.
- Role tokens (Tailwind names): `bg-background`, `bg-surface`, `bg-surface-muted`, `border-border-subtle`, `text-foreground`, `text-muted-ink`, `bg-primary` + `text-primary-ink` (yellow), `text-brand`, `outline-focus`. Prefer these in new markup.
- Shared classes: `.app-primary` (yellow card-stock, the one filled action per screen), `.app-secondary`, `.app-field`, `.today-*` panels, `.dashboard-tab(s)`, `.dashboard-empty`.
- Type: Nunito for everything; Fredoka only for the screen title (h1) and section heads (h2). Weights 500, 700, 800 (`font-black` renders 800). Fixed scale, no fluid heads.
- Selection and current state are an ink pill (`bg-foreground text-background`), as the public nav marks the current page. Links and focus are blue. Yellow marks the primary action only.
- Never: gradients on buttons, heroes or tabs; glow orbs; tracked uppercase labels (`uppercase tracking-*` kickers become sentence-case `text-sm font-bold text-muted-ink`); icons in coloured coins on every stat; emoji as icons; `transition-all`.
- Density: controls 40 to 44px tall, tables before cards, one card recipe (`rounded-3xl border bg-surface shadow-[var(--shadow-card)]`), no card inside a card.
- Every data region draws the states it has logic for: loading (skeleton in the shape of the content), empty (`.dashboard-empty` plus the one action), error, full.
- Dark mode is kept: every `dark:` variant must still read; check both.

## Controls
- Primary: yellow `bg-primary`, ink text, 3px darker edge below, 14px radius, 44px public / 40 to 44px app.
- Secondary: surface fill, 1px `border-subtle` outline, same radius and height.

## Motion
- Character: brisk. `transform`, `opacity`, colour and shadow only, 120 to 220ms; one reveal at most; reduced motion ends everything at once.

## Exports
Tailwind v4 `@theme` blocks in `frontend/src/app/globals.css` (the colour remap and the role tokens above).
