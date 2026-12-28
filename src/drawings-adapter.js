import { BUILDING_61_DRAWING_CATALOG, BUILDING_62_DRAWING_CATALOG } from './building-61-drawing-catalog.js?v=20261224-ui24';
import { BUILDING_MCR_DRAWING_CATALOG } from './building-MCR-drawing-catalog.js';

const catalogs = [BUILDING_61_DRAWING_CATALOG, BUILDING_62_DRAWING_CATALOG, BUILDING_MCR_DRAWING_CATALOG];
const text = value => String(value ?? '').trim();

export function buildDrawingsModel({ catalogs: sourceCatalogs = catalogs } = {}) {
  const records = sourceCatalogs.flatMap(catalog => Array.isArray(catalog) ? catalog : []).map(sheet => ({ ...sheet, sheetNumber: text(sheet.sheetNumber), title: text(sheet.sheetTitle || sheet.title), sourcePage: sheet.pageNumber || sheet.pdfPageNumber || null }));
  return { records, disciplines: [...new Set(records.map(item => item.discipline).filter(Boolean))].sort() };
}

export async function loadDrawingSpecificationRelationships({ basePath = 'project-data/bedford/relationships', onUnavailable } = {}) {
  const results = await Promise.all(['61', '62', 'MCR'].map(async buildingId => {
    try {
      const response = await fetch(`${basePath}/building-${buildingId}-spec-links.json`,{cache:'no-cache'});
      if (!response.ok) throw new Error('Relationship file unavailable');
      const data = await response.json();
      const sheets = data?.results ?? data;
      if (!sheets || typeof sheets !== 'object' || Array.isArray(sheets) ||
          !Object.values(sheets).some(sheet => Array.isArray(sheet?.links))) {
        throw new Error('Missing sheet relationships');
      }
      return data;
    } catch {
      onUnavailable?.(buildingId);
      return {};
    }
  }));
  return results.flatMap(value => Object.entries(value?.results || value || {}).flatMap(([sheetNumber, item]) => (Array.isArray(item?.links) ? item.links : []).map(link => ({ ...link, sheetNumber }))));
}

export function relationshipsForDrawing(relationships = [], sheetNumber = '') { return relationships.filter(item => text(item.sheetNumber).toUpperCase() === text(sheetNumber).toUpperCase()); }
