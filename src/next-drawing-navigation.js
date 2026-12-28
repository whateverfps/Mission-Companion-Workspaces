const text = value => String(value ?? '').trim();

export function createNextDrawingTarget({ projectId = '', documentId = '', drawingSetId = '', sheetId = '', pageId = '', pageNumber = null, sheetNumber = '', sheetTitle = '', buildingId = '', sourceFileName = '', origin = 'next' } = {}) {
  return { kind: 'drawing', projectId: text(projectId), documentId: text(documentId), drawingSetId: text(drawingSetId), sheetId: text(sheetId || sheetNumber), pageId: text(pageId), pageNumber: Number.isFinite(Number(pageNumber)) ? Number(pageNumber) : null, sheetNumber: text(sheetNumber || sheetId), sheetTitle: text(sheetTitle), buildingId: text(buildingId), sourceFileName: text(sourceFileName), origin };
}

export function preserveDrawingOrigin(target, origin = {}) { return { ...target, origin: origin.route || origin.origin || target.origin || 'next', returnContext: origin.returnContext || origin.returnTarget || origin.route || null }; }
