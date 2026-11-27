# Adharsha Velen · AI Engineer portfolio

**Forward Pass** is a single-page portfolio told as one inference run. The visitor is the input, each section is a layer, and contact is the output.

| Layer | Section | What it shows |
|---|---|---|
| L0 · input | Hero | Name, a one-line thesis and the current role, beside a glowing 3D network sphere |
| — | Thesis | A pinned statement whose words light up as you scroll, over a data stream that strengthens with it |
| L1 · embedding | Experience | Five roles on a real time axis; select one to read its highlights |
| L2 · attention | Expertise | A skills × roles table: a cell is filled only where the résumé names the skill in that role |
| L3 · agents | Systems | A retrieval-pathways diagram of its evidence step, then the fraud platform's LangGraph workflow, runnable in the browser with failure injection and human approval, plus its system architecture |
| L4 · inference | Projects | Three projects at their real status, with evidence, limits and source links |
| L5 · output | Contact | Email, LinkedIn, GitHub, résumé PDF |

All content comes from one source résumé and from each project's own documentation (see `src/content/`). Nothing on the page goes beyond those sources.

## Stack

- **Next.js 16** (App Router, static export), **TypeScript**, **Tailwind CSS 4**
- **React Three Fiber / Three.js:** the 3D network sphere. Custom shaders (soft nodes, depth-faded edges, halo and rim, signal pulses); per-frame values are written into typed arrays and the live materials.
- **React Flow (@xyflow/react):** agent workflow and architecture diagrams, with custom pulse edges
- **Lenis:** smooth scrolling
- **Playwright + axe-core:** end-to-end, accessibility and layout-shift tests; screenshots

Fonts (Newsreader, Geist, Geist Mono) are self-hosted through `next/font`. There are no trackers, analytics or external runtime requests.

## Performance and accessibility choices

- **3D on interaction only.** The WebGL sphere (~0.9 MB of JS) loads on the visitor's first pointer move, scroll, touch or key press. Until then a static SVG of the same sphere shows.
- **No 3D where it doesn't fit.** Phones and narrow windows (<768px), reduced-motion users, data-saver mode and machines without WebGL keep the static sphere.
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
  components/     Lattice (wrapper) + SphereScene (3D) + SphereFallback (SVG), Thesis + DataStream, RetrievalPaths, Timeline, AttentionMatrix, AgentGraph, Systems, Chrome (nav, theme, scroll), Icons
  content/        profile.ts (résumé-derived content), systems.ts (diagram data from the fraud platform docs)
  lib/sphere.ts   deterministic network-sphere geometry shared by WebGL and SVG (lib/lattice.ts keeps the layer names)
tests/            site, layout-shift and screenshot specs
scripts/          static server, résumé PDF printer
```
