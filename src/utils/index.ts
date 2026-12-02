export const normalizeSearch = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[\s_.-]/g, '')
