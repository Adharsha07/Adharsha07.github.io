# Adharsha Velen · AI Engineer portfolio

**Forward Pass** is a single-page portfolio told as one inference run. The visitor is the input, each section is a layer, and contact is the output.

| Layer | Section | What it shows |
|---|---|---|
| L0 · input | Hero | On landing the sphere ignites first (a point of light, a shockwave, the network drawing in); then a liquid-glass name card arrives, small neurons fly out of the sphere into it and stay there as a living network behind the name and role line, and the rest of the text follows. Beside it, an interactive neural intelligence core (layered neurons, cascading impulses, a liquid-glass shell) that responds to the pointer and bursts apart as you scroll on |
| — | Approach | "From Proof of Concept to Production-Grade Intelligence." A pinned statement whose words light up as you scroll, over a data stream that strengthens with it; then the approach in three parts (foundations, lifecycle, adoption) and a four-beat close, each rising in as it scrolls into view |
| L1 · pretraining | Experience | One persistent WebGL neural particle sphere with five liquid-glass company cards around it. Hovering a card tints and draws the network toward it; opening one dives through it: the sphere streaks out past the camera, the other cards fly off the edges, and that company's system (agent clusters, a transaction network, infrastructure tiers, logistics routes, analytical clusters) rises out of the depth while the card expands in place into the same full case study as its page. Its sections rise in as you scroll deeper; previous/next dive from one system to the next, and Back surfaces to the sphere |
| L2 · attention | Expertise | Skill streams: every role-to-skill fact from the resume flows through a sphere core to the skill; trace a role or skill, filter by domain, or switch to Timeline or Table |
| L3 · agents | Systems | A retrieval-pathways diagram of its evidence step, then the fraud platform's LangGraph workflow (a two-row run of its steps, the human approval in its own colour), runnable in the browser with failure injection and human approval, plus a system architecture map, coloured by kind of part, with four traceable flows |
| L4 · inference | Projects | Six projects (healthcare first, then fraud analytics) as glass hook cards, each in its own colour with its particle form, a main skill and, where the app has a dashboard, a tilted glimpse of its screenshot. Opening one bursts it into a quick overview with a real dashboard screenshot, evidence and links; full details are one click further |
| L5 · output | Contact | Email, LinkedIn, GitHub and résumé PDF, beside an output layer whose three neurons are the three channels (hovering a button lights its path) |

**Case studies** (opened in place from the Experience cards, and also at `/experience/<slug>/`): one per role with an industry graphic, an interactive React Flow architecture (conceptual), engineering contributions, challenges, impact, stack and a synthetic-data demo (agentic RAG, fraud scoring, data pipeline and API, demand forecasting, hospital operations dashboard).

All content comes from one source résumé and from each project's own documentation (see `src/content/`). Nothing on the page goes beyond those sources.

## Stack

- **Next.js 16** (App Router, static export), **TypeScript**, **Tailwind CSS 4**
- **React Three Fiber / Three.js:** the 3D network sphere. Custom shaders (soft nodes, depth-faded edges, halo and rim, signal pulses); per-frame values are written into typed arrays and the live materials.
- **React Flow (@xyflow/react):** the runnable agent workflow, with custom pulse edges. The architecture map is hand-routed SVG.
- **Liquid glass:** refraction with chromatic dispersion as an SVG backdrop filter (`lib/liquidGlass.ts`, ported from the installed liquid-glass skill, MIT notice kept), plus CSS rim, Fresnel edge and pointer specular
- **Lenis:** smooth scrolling
- **Playwright + axe-core:** end-to-end, accessibility and layout-shift tests; screenshots

Fonts (Newsreader, Geist, Geist Mono) are self-hosted through `next/font`. There are no trackers, analytics or external runtime requests.

## Performance and accessibility choices

- **Sphere on arrival, without blocking first paint.** A static SVG of the sphere paints with the HTML; at the first idle moment the animated sphere takes over and plays its arrival. WebGL (Three.js, ~0.9 MB) only on wide screens with WebGL.
- **A lighter sphere where 3D doesn't fit.** Phones, narrow windows, low-core devices and no-WebGL get a Canvas 2D sphere (a few KB). Reduced motion and data saver keep the static SVG.
- **Sphere cursor** for mouse and pen only; touch, reduced motion and forced-colours keep the system cursor.
- **Project forms are Canvas 2D** (`lib/particleForms.ts`, no Three.js): a few hundred points each, batched fills, drawn only while on screen. Reduced motion draws one still frame.
- **Diagrams load as you approach.** React Flow mounts when the systems section comes near the viewport. A placeholder reserves the exact height per breakpoint, so nothing shifts (covered by a test).
- **Reduced motion.** Lenis, the token entrance, the thesis animation and the edge pulses are all disabled, and content is shown in its final state.
- **Contrast.** Contrast is checked by axe in both themes. Every control has a visible focus ring and a 44px minimum target.

## Develop

```bash
npm install
npm run dev
```

## Build, test, résumé PDF

```bash
npm run build            # static export to ./out
npm run resume:pdf       # prints /resume to public/ and out/ Adharsha_Velen_Resume.pdf (uses local Chrome)
npm test                 # Playwright: desktop 1440, tablet 820, mobile (Pixel 7)
npm run screens          # section screenshots into ./screenshots
npm run serve            # serve ./out on http://127.0.0.1:4173
```

Tests run against the production export and use the locally installed Google Chrome (`channel: "chrome"`), so no browser download is needed.

> Stop `npm run dev` before `npm run build`; both write to `.next`, and running them together produced stale CSS during development.

## Deploy (GitHub Pages, free for public repositories)

`.github/workflows/deploy.yml` type-checks, lints, builds, runs the Playwright suite and deploys `out/` to GitHub Pages on every push to `main`. The base path and site URL come from the repository name:

- `<user>.github.io` repository → served from the root
- any other repository → served from `/<repo>`

To enable it, push the repository to GitHub, then set **Settings → Pages → Source** to **GitHub Actions**. See `.env.example` for the two build variables if you host elsewhere.

## Project layout

```
src/
  app/            page, layout (metadata, JSON-LD), /resume, robots, sitemap, globals.css (tokens)
  components/     Lattice (wrapper) + SphereScene (3D) + SphereFallback (SVG) + MiniSphere (Canvas 2D), ProjectVisual, SphereCursor, Thesis + DataStream, RetrievalPaths, experience/ (ExperienceUniverse cards + in-place case study, ExperienceField particle system), case/ (case-study sections, architecture, demos), Expertise (+ AttentionMatrix table view), AgentGraph, ArchitectureMap, Systems, Chrome (nav, theme, scroll), Icons
  content/        profile.ts (résumé-derived content), systems.ts + architecture.ts (diagram data from the fraud platform docs)
  lib/sphere.ts   deterministic network-sphere geometry shared by WebGL and SVG (lib/lattice.ts keeps the layer names)
  lib/burst.ts    the radial burst shared by the hero sphere and the project forms
  lib/experienceFormations.ts, lib/experienceQuality.ts   the Experience particle formations and per-device density
  lib/dotSphere.ts, lib/particleForms.ts   Canvas 2D renderers: the sphere (phones, cursor, badges) and the six project forms
tests/            site, layout-shift and screenshot specs
scripts/          static server, résumé PDF printer
```
