import {bedfordPageLengths} from './chief-page-lengths.js?v=local-review-1';

// The shell already loads the spec index. Reuse its text, keeping the original
// page numbers. A changed section must be re-indexed before it can be cited.
const cached = new WeakMap();
export function manualPages(sections, map = bedfordPageLengths) {
  if (cached.has(sections) && map === bedfordPageLengths) return cached.get(sections);
  const pages = [];
  for (const section of sections) {
    const entry = map[section.sectionNumber];
    if (!entry || section.sourcePageAudit !== 'verified-heading') continue;
    const [start, ...lengths] = entry;
    if (+section.sourcePage !== start || +section.sourcePageEnd !== start + lengths.length - 1) continue;
    const text = (section.indexedContent || section.text || '').replace(/\s+/g, ' ').trim();
    if (!text || text.length !== lengths.reduce((n,x) => n + (x ? x + 1 : 0), -1)) continue;
    let at = 0;
    const pieces = lengths.map(n => {
      if (!n) return '';
      const piece = text.slice(at,at+n);
      at += n+1;
      return piece;
    });
    if (pieces.filter(Boolean).join(' ') !== text) continue;
    pieces.forEach((piece,i) => { pages[start+i-1] = piece; });
  }
  if (map === bedfordPageLengths) cached.set(sections,pages);
  return pages;
}
