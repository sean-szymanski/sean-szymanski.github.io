# Sean Szymanski personal website

Static Astro site replacing a Wix site. Owner is a mechanical engineer, not a web developer: explain in plain language.
Run: `npm run dev` (http://localhost:4321). Build: `npm run build` → `dist/`. Published via GitHub Pages (see Publishing below).

## Working rules
- Don't create, edit, move or delete files, or run commands that change anything, until Sean says "go ahead" / approves. Reading is fine.
- For each approved change: say what will change and in which files, make only that change, then briefly explain. Minimal edits; no refactoring he didn't ask for.
- Ask before npm install, starting the dev server, or any Git/GitHub action. Never commit or push without his say-so.
- Keep token use low. Sean verifies changes in his own browser; don't screenshot or test unless asked.
- When telling Sean where to make a change himself, always give the file path and line number(s).
- After making a change, summarize it as a short list: the file path (e.g. `src/pages/resume.astro`) on its own line directly above its bullets, not in the intro sentence; then one bullet per change starting with the bold line number(s), e.g. "**Lines 15–16:** button text now reads …" / "**Line 23:** `gap: 2.5rem` = space between buttons". Say what each value controls so he can tweak it.
- If a request would make editing harder or slow the site, say so and suggest a simpler option.
- Known issues for later go in `Current Problems.txt`.

## Editing model (keep it this way)
Sean edits all text and photos in `content/`, never layout code. `content/HOW-TO-EDIT.txt` is his guide (its photography section is outdated).
- One folder per page: home, about, contact, resume, passions, portfolio (all project text in portfolio/portfolio.txt, "=== group / folder" blocks, file order = site order; photos in professional/ and other/ project folders), adventure (all text in adventure/adventure.txt, "=== Section N: folder-without-number" blocks, file order = page order; photos in section folders), tinkering (formerly "design"; text.txt intro + photos directly in the folder, one left-to-right brick gallery), photography, _templates.
- .txt format: `Key: value` lines, one blank line, then body text (Markdown).
- Leading numbers on folders/files (01-, 0010 ) set order and aren't shown.
- `src/lib/content.ts` reads content: doc(), images(), firstImage(), projects(), sections(), subdirs(). `galleries()` there is legacy/unused.

## Code map
- Pages: `src/pages/` (index = landing, portfolio, detailed-portfolio, resume, passions, adventure, tinkering (/design redirects here), about, contact, photography/index.astro). URLs lowercase.
- `src/layouts/Base.astro` (props: title, hideHeader, hideFooter; preloads font), `src/components/` (Header with menu, Footer, Story), `src/styles/global.css`, `src/lib/url.ts` (link() adds base path).
- Font: `src/assets/fonts/LuloClean.otf` (@font-face in global.css). License for web use not yet confirmed.

## Design decisions
- Header #2c2c2c, name in Lulo Clean #fa9d11, tagline "adventurer | athlete | engineer". Menu: Portfolio (Resume, Detailed portfolio), Passions (Adventure, Photography, Tinkering), About, Contact; collapses at 820px.
- Footer #2c2c2c, orange top border, right-aligned name + italic "Mechanical Engineer".
- Landing: no header/footer, hero photo with name, tagline, bio, Professional/Personal buttons. Phones (≤820px) show a separate photo: any file in content/home/ starting with "phone" (currently phone.jpg, mountain bike), via `<picture>` in index.astro; tagline shrinks to one line on phones (global.css).
- Phones: side margin 2rem (`.wrap` media rule in global.css); Passions cards become raised boxes with arrow after heading (passions.astro, phone only).
- Passions: three cards with photo + title only (card text keys in passions/text.txt left blank; `<p>` only renders if text). Intro blurb under the heading.
- Adventure: bottom "More Adventures" grid section = left-to-right brick layout script in adventure.astro (MAX_COLUMNS/MIN_WIDTH/GAP), heading same size as page h1, orange underline, 6rem space above.
- Tinkering: heading + full-width intro + one brick gallery (script in tinkering.astro), white behind transparent images, 8rem below gallery. Photography also has 8rem below gallery.
- CSS gotcha: Astro scoped styles don't beat global `.wrap { padding }`, so put spacing on an inner element (margin) instead.
- Detailed portfolio: photos in one column, no jump links.
- Contact: compact dark card, no labels (Name, Position, Location, Phone, Email from contact/text.txt).
- Photography: single gallery, photos directly in `content/photography/`, caption = file name minus number and extension ("0010 Aoraki.jpg" → "Aoraki"); blurb from photography/text.txt. Page-specific styles live in a `<style is:global>` block in photography/index.astro (not global.css): dark background, orange line under header, centered all-caps hover caption, shortest-column tile layout script (MAX_COLUMNS / MIN_WIDTH / GAP), lightbox viewer.

## Still open
Replace placeholder images and resume image/PDFs; first mobile pass done 2026-12-18 (Sean checks with browser phone view F12 → Ctrl+Shift+M; may revisit landing phone photo: face can sit behind the text); landing hero text alignment is fine as is (decided 2026-12-18); videos shrunk and spelling fixed 2026-12-19; optional photo shrinking, font license and Odysseus cover photo are in To Do.txt / Current Problems.txt.
SEO is done (see `To Do.txt`); next for Sean: check Search Console in a few days, replace resume/portfolio placeholders in the next version.

## Publishing (status as of 2026-12-19)
- Repo: github.com/sean-szymanski/sean-szymanski.github.io (public, branch `main`). Local folder is a Git repo with `origin` set; commits use sean-szymanski@users.noreply.github.com (repo-local config). Pushing = Sean's approval each time.
- Every push to `main` builds and deploys via `.github/workflows/deploy.yml` (withastro/action@v3, `node-version: 24`; Astro needs Node >=22.23).
- Pages Source = GitHub Actions. Node 24 build works; site is live at https://sean-szymanski.com with Enforce HTTPS on.
- Domain sean-szymanski.com bought at Cloudflare. DNS: 4 A records on `@` → 185.199.108-111.153, CNAME `www` → sean-szymanski.github.io, all "DNS only" (grey cloud), plus Google's verification TXT record (keep it). Custom domain set in repo Settings → Pages (no CNAME file needed with Actions).
- 2026-12-18: all local work (site address https://sean-szymanski.com in astro.config.mjs line 11, Design→Tinkering rename with /design redirect, gallery/layout changes, mobile pass) committed as 9cec83d and pushed. Sean prefers batching changes into infrequent pushes.
- Google Search Console: Domain property verified (auto via Cloudflare). Sitemap submitted 2026-12-19 (Domain property needs the full URL https://sean-szymanski.com/sitemap.xml); home page already indexed, re-indexing requested. LinkedIn link preview checked OK.
- SEO added and pushed 2026-12-19 as 2f164f3 (no npm install; deploy succeeded): `src/pages/sitemap.xml.ts` (auto-lists src/pages, trailing-slash URLs), `public/robots.txt`, and in Base.astro: canonical, Open Graph/Twitter tags (preview = home hero resized to 1200px jpg), Person JSON-LD on home page only (name from home, jobTitle/location from contact/text.txt, sameAs from "Profiles:" line in content/home/text.txt).
- No `gh` CLI installed; GitHub's public API works for checking workflow runs (job logs need Sean to screenshot them).
