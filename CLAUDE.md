# Sean Szymanski personal website

Static Astro site replacing a Wix site. Owner is a mechanical engineer, not a web developer: explain in plain language.
Run: `npm run dev` (http://localhost:4321). Build: `npm run build` → `dist/`. Will deploy to GitHub Pages (`.github/workflows/deploy.yml`), custom domain later.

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
- One folder per page: home, about, contact, resume, passions, portfolio (all project text in portfolio/portfolio.txt, "=== group / folder" blocks, file order = site order; photos in professional/ and other/ project folders), adventure (all text in adventure/adventure.txt, "=== Section N: folder-without-number" blocks, file order = page order; photos in section folders), design (numbered section folders with section.txt), photography, _templates.
- .txt format: `Key: value` lines, one blank line, then body text (Markdown).
- Leading numbers on folders/files (01-, 0010 ) set order and aren't shown.
- `src/lib/content.ts` reads content: doc(), images(), firstImage(), projects(), sections(), subdirs(). `galleries()` there is legacy/unused.

## Code map
- Pages: `src/pages/` (index = landing, portfolio, detailed-portfolio, resume, passions, adventure, design, about, contact, photography/index.astro). URLs lowercase.
- `src/layouts/Base.astro` (props: title, hideHeader, hideFooter; preloads font), `src/components/` (Header with menu, Footer, Story), `src/styles/global.css`, `src/lib/url.ts` (link() adds base path).
- Font: `src/assets/fonts/LuloClean.otf` (@font-face in global.css). License for web use not yet confirmed.

## Design decisions
- Header #2c2c2c, name in Lulo Clean #fa9d11, tagline "adventurer | athlete | engineer". Menu: Portfolio (Resume, Detailed portfolio), Passions (Adventure, Photography, Design), About, Contact; collapses at 820px.
- Footer #2c2c2c, orange top border, right-aligned name + italic "Mechanical Engineer".
- Landing: no header/footer, hero photo with name, tagline, bio, Professional/Personal buttons.
- Detailed portfolio: photos in one column, no jump links.
- Contact: compact dark card, no labels (Name, Position, Location, Phone, Email from contact/text.txt).
- Photography: single gallery, photos directly in `content/photography/`, caption = file name minus number and extension ("0010 Aoraki.jpg" → "Aoraki"); blurb from photography/text.txt. Page-specific styles live in a `<style is:global>` block in photography/index.astro (not global.css): dark background, orange line under header, centered all-caps hover caption, shortest-column tile layout script (MAX_COLUMNS / MIN_WIDTH / GAP), lightbox viewer.

## Still open
Replace placeholder images and resume image/PDFs; check on phone; decide landing hero text alignment; publish to GitHub Pages (set `site`/`base` in astro.config.mjs, walk Sean through repo + Pages step by step); large photo files slow builds (see Current Problems.txt).
