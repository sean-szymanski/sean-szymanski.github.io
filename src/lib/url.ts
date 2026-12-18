// Prefixes links with the site's base path (needed on github.io/repo-name, harmless otherwise).
const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const link = (path: string) => `${base}${path}`;
