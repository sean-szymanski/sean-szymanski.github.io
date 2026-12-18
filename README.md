# Sean's website

Static site built with [Astro](https://astro.build). **Everyday editing happens only in the `content/` folder. Read `content/HOW-TO-EDIT.txt`.**

## Run it locally (Windows)

1. Install Node.js LTS and Git. Open this folder in VS Code, then open a terminal.
2. First time only: `npm install`
3. `npm run dev`, then open http://localhost:4321 (Ctrl+C stops it).

`npm run build` makes the finished site in `dist/`.

## Where the code lives (you shouldn't need this)

- `content/`: all text and photos, one folder per page
- `src/pages/`: one layout file per page
- `src/components/`: header, footer, text-and-photo block
- `src/lib/content.ts`: reads the content folder
- `src/styles/global.css`: colors and font (top of the file)
- `astro.config.mjs`: site address settings for publishing
- `.github/workflows/deploy.yml`: publishes to GitHub Pages
