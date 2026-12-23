const base = import.meta.env.BASE_URL.replace(/\/$/, '');

export const withBase = (path: string) => `${base}${path}`;

export const isCurrent = (path: string, { pathname }: URL) => pathname.replace(/(index)?\.html$/, '').replace(/\/$/, '') === withBase(path).replace(/\/$/, '');
