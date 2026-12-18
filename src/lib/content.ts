// Reads everything in the /content folder. You normally never edit this file.
import type { ImageMetadata } from 'astro';
import { marked } from 'marked';

const texts = import.meta.glob('/content/**/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const imageMods = import.meta.glob<{ default: ImageMetadata }>('/content/**/*.{jpg,jpeg,png,webp,avif,gif,JPG,JPEG,PNG,WEBP,GIF}', { eager: true });
const fileUrls = import.meta.glob('/content/**/*.{pdf,mp4,webm,mov,PDF,MP4,WEBM,MOV}', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
const baseOf = (p: string) => p.slice(p.lastIndexOf('/') + 1);
const root = (dir: string) => `/content/${dir}`.replace(/\/$/, '');
const lc = <T>(o: Record<string, T>) => new Map(Object.entries(o).map(([k, v]) => [k.toLowerCase(), v] as const));
const textMap = lc(texts);
const fileMap = lc(fileUrls);

export type Img = { name: string; path: string; data: ImageMetadata };
export type Media = { kind: 'img'; name: string; data: ImageMetadata } | { kind: 'video'; name: string; url: string };

const allImages: Img[] = Object.entries(imageMods).map(([path, m]) => ({ name: baseOf(path), path, data: m.default }));
const imageByPath = new Map(allImages.map((i) => [i.path.toLowerCase(), i]));

export const slugOf = (folder: string) => folder.replace(/^\d+[-_ ]+/, '');
export const humanize = (folder: string) =>
  slugOf(folder).replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/** Names of the sub-folders of a content folder, in order (01-, 02-, ...). */
export function subdirs(dir: string): string[] {
  const pre = root(dir) + '/';
  const set = new Set<string>();
  for (const p of [...Object.keys(texts), ...Object.keys(imageMods), ...Object.keys(fileUrls)]) {
    if (!p.startsWith(pre)) continue;
    const rest = p.slice(pre.length);
    const i = rest.indexOf('/');
    if (i > 0) set.add(rest.slice(0, i));
  }
  return [...set].sort(natural);
}

/** Images directly inside a folder, sorted by filename. */
export function images(dir: string): Img[] {
  const pre = root(dir) + '/';
  return allImages.filter((i) => i.path.startsWith(pre) && !i.path.slice(pre.length).includes('/')).sort((a, b) => natural(a.name, b.name));
}
export const firstImage = (dir: string, prefix?: string) =>
  (prefix ? images(dir).find((i) => i.name.toLowerCase().startsWith(prefix.toLowerCase())) : undefined) ?? images(dir)[0];

export const imageNamed = (dir: string, name: string) => imageByPath.get(`${root(dir)}/${name}`.toLowerCase());

/** Videos directly inside a folder. */
export function videos(dir: string): { name: string; url: string }[] {
  const pre = root(dir) + '/';
  return Object.entries(fileUrls)
    .filter(([p]) => p.startsWith(pre) && !p.slice(pre.length).includes('/') && /\.(mp4|webm|mov)$/i.test(p))
    .map(([p, url]) => ({ name: baseOf(p), url }))
    .sort((a, b) => natural(a.name, b.name));
}
export const fileUrl = (dir: string, name: string) => fileMap.get(`${root(dir)}/${name}`.toLowerCase());

export type Doc = { meta: Record<string, string>; body: string; html: string };

/** Reads a .txt file: "Key: value" lines, a blank line, then the text. */
export function doc(dir: string, name = 'text.txt'): Doc | undefined {
  const raw = textMap.get(`${root(dir)}/${name}`.toLowerCase());
  if (raw === undefined) return undefined;
  const lines = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');
  const meta: Record<string, string> = {};
  let i = 0;
  for (; i < lines.length; i++) {
    const m = lines[i].match(/^([A-Za-z][A-Za-z ]{0,30}):\s*(.*)$/);
    if (!m) break;
    meta[m[1].toLowerCase().replace(/\s+/g, '')] = m[2].trim();
  }
  const body = lines.slice(i).join('\n').trim();
  return { meta, body, html: marked.parse(body, { async: false }) as string };
}

export type Project = {
  slug: string; name: string; title?: string; role?: string; dates?: string; summary: string;
  html: string; cover?: Img; media: Media[]; url?: string; urlLabel: string;
  posX: string; posY: string; zoom: number; // card picture position + zoom, from "Card image:" in content/portfolio/portfolio.txt
  galleries: Media[][]; // loose photos first, then each "gallery..." sub-folder; empty ones left out
};

/** Photos and videos directly inside a folder, sorted by filename. */
const mediaIn = (dir: string): Media[] => [
  ...images(dir).map((i) => ({ kind: 'img' as const, name: i.name, data: i.data })),
  ...videos(dir).map((v) => ({ kind: 'video' as const, name: v.name, url: v.url })),
].sort((a, b) => natural(a.name, b.name));

// "30" or "30%" -> "30%"; missing -> "50%" (centered)
const pct = (v?: string) => { const n = parseFloat(v ?? ''); return Number.isFinite(n) ? `${n}%` : '50%'; };

// content/portfolio/portfolio.txt: "Shape: 2 / 1" + notes at the top, then one block per project starting "=== group / folder"
type Entry = { group: string; folder: string; d: Doc };
const pfRaw = (textMap.get('/content/portfolio/portfolio.txt') ?? '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const [pfTop, ...pfBlocks] = pfRaw.split(/^===[ \t]*/m);
export const cardShape = pfTop.match(/^Shape:\s*(.+)$/m)?.[1].trim() || '2 / 1';
const pfEntries: Entry[] = pfBlocks.map((block) => {
  const nl = block.indexOf('\n');
  const head = (nl < 0 ? block : block.slice(0, nl)).trim();
  const slash = head.indexOf('/');
  const group = head.slice(0, slash).trim().toLowerCase();
  const folder = head.slice(slash + 1).trim();
  const lines = (nl < 0 ? '' : block.slice(nl + 1)).trim().split('\n');
  const meta: Record<string, string> = {};
  let i = 0;
  for (; i < lines.length; i++) {
    const m = lines[i].match(/^([A-Za-z][A-Za-z ]{0,30}):\s*(.*)$/);
    if (!m) break;
    meta[m[1].toLowerCase().replace(/\s+/g, '')] = m[2].trim();
  }
  const body = lines.slice(i).join('\n').trim();
  return { group, folder, d: { meta, body, html: marked.parse(body, { async: false }) as string } };
});

export function projects(group: 'professional' | 'other'): Project[] {
  const out: Project[] = [];
  const folders = subdirs(`portfolio/${group}`);
  for (const { folder: listed, d } of pfEntries.filter((e) => e.group === group)) {
    const folder = folders.find((f) => f.toLowerCase() === listed.toLowerCase());
    if (!folder) throw new Error(`content/portfolio/portfolio.txt lists "=== ${group} / ${listed}" but there is no folder content/portfolio/${group}/${listed} with photos in it. Check the spelling.`);
    if (/^(no|hide|hidden|false|off)$/i.test(d.meta.show ?? '')) continue; // "Show: no" hides the project
    const dir = `portfolio/${group}/${folder}`;
    const media = mediaIn(dir);
    const galleryFolders = subdirs(dir).filter((f) => /^gallery/i.test(f)).map((f) => mediaIn(`${dir}/${f}`)).filter((g) => g.length > 0);
    // Loose photos only show on Detailed Portfolio when the project has no galleries yet (they're still the card picture)
    const galleries = galleryFolders.length > 0 ? galleryFolders : [media].filter((g) => g.length > 0);
    const firstPara = d.body.split(/\n\s*\n/)[0] ?? '';
    const [x, y, z] = (d.meta.cardimage ?? '').split('|').map((s) => s.trim());
    out.push({
      slug: slugOf(folder), name: d.meta.name ?? humanize(folder), title: d.meta.title, role: d.meta.role, dates: d.meta.dates,
      summary: d.meta.summary ?? firstPara, html: d.html, cover: firstImage(dir, 'cover'), media,
      url: d.meta.link, urlLabel: d.meta.linklabel ?? 'Learn more',
      posX: pct(x), posY: pct(y), zoom: Math.max(1, (parseFloat(z ?? '') || 100) / 100),
      galleries,
    });
  }
  return out;
}

export type Section = { slug: string; title?: string; layout: 'side' | 'grid'; photos: Media[]; html: string; url?: string; urlLabel: string };

/** Blocks for the Adventure and Design pages. If the page has one text file (e.g. content/adventure/adventure.txt with
 *  "=== Section 1: skiing" blocks), it's used, in file order; otherwise each sub-folder's section.txt. Photos come from the sub-folders. */
export function sections(dir: string): Section[] {
  const out: Section[] = [];
  const name = dir.slice(dir.lastIndexOf('/') + 1);
  const raw = textMap.get(`${root(dir)}/${name}.txt`.toLowerCase());
  if (raw !== undefined) {
    const folders = subdirs(dir);
    for (const block of raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split(/^===[ \t]*/m).slice(1)) {
      const nl = block.indexOf('\n');
      const head = (nl < 0 ? block : block.slice(0, nl)).trim();
      const want = head.slice(head.indexOf(':') + 1).trim().toLowerCase();
      const folder = folders.find((f) => slugOf(f).toLowerCase() === want || f.toLowerCase() === want);
      if (!folder) console.warn(`[adventure] content/${dir}/${name}.txt has "=== ${head}" but no folder with photos named "${want}" was found, so it shows as text only. Check the spelling if that is wrong.`);
      const lines = (nl < 0 ? '' : block.slice(nl + 1)).trim().split('\n');
      const meta: Record<string, string> = {};
      let i = 0;
      for (; i < lines.length; i++) {
        const m = lines[i].match(/^([A-Za-z][A-Za-z ]{0,30}):\s*(.*)$/);
        if (!m) break;
        meta[m[1].toLowerCase().replace(/\s+/g, '')] = m[2].trim();
      }
      const body = lines.slice(i).join('\n').trim();
      out.push({
        slug: folder ? slugOf(folder) : want, title: meta.title, layout: meta.layout?.toLowerCase().startsWith('grid') ? 'grid' : 'side',
        photos: folder ? mediaIn(`${dir}/${folder}`) : [], html: marked.parse(body, { async: false }) as string, url: meta.link, urlLabel: meta.linklabel ?? 'Learn more',
      });
    }
    return out;
  }
  for (const folder of subdirs(dir)) {
    const d = doc(`${dir}/${folder}`, 'section.txt');
    if (!d) continue;
    out.push({
      slug: slugOf(folder), title: d.meta.title, layout: d.meta.layout?.toLowerCase().startsWith('grid') ? 'grid' : 'side',
      photos: mediaIn(`${dir}/${folder}`), html: d.html, url: d.meta.link, urlLabel: d.meta.linklabel ?? 'Learn more',
    });
  }
  return out;
}

export type Photo = { data: ImageMetadata; title: string; caption: string };
export type Gallery = { slug: string; title: string; description?: string; photos: Photo[]; cover?: ImageMetadata };

function findPhoto(dir: string, ref: string): Img | undefined {
  const target = decodeURI(new URL(ref, `file://${root(dir)}/`).pathname).toLowerCase();
  const direct = imageByPath.get(target);
  if (direct) return direct;
  if (!ref.includes('/')) {
    const want = ref.toLowerCase();
    return allImages.find((i) => i.path.startsWith('/content/photography/') && i.name.toLowerCase() === want);
  }
}

export function galleries(): Gallery[] {
  const out: Gallery[] = [];
  for (const folder of subdirs('photography')) {
    const dir = `photography/${folder}`;
    const d = doc(dir, 'photos.txt');
    if (!d) continue;
    const photos: Photo[] = [];
    const used = new Set<string>();
    for (const line of d.body.split('\n')) {
      if (!line.trim() || line.trim().startsWith('#')) continue;
      const [file, title = '', ...cap] = line.split('|').map((s) => s.trim());
      const hit = findPhoto(dir, file);
      if (!hit) { console.warn(`[photos] Missing file "${file}" listed in content/${dir}/photos.txt`); continue; }
      used.add(hit.path);
      photos.push({ data: hit.data, title, caption: cap.join(' | ') });
    }
    for (const i of images(dir)) if (!used.has(i.path)) photos.push({ data: i.data, title: '', caption: '' });
    const cover = d.meta.cover ? findPhoto(dir, d.meta.cover)?.data : photos[0]?.data;
    out.push({ slug: slugOf(folder), title: d.meta.title ?? humanize(folder), description: d.meta.description, photos, cover });
  }
  return out;
}
