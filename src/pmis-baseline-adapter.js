const text = value => value == null ? '' : String(value).trim();
const list = value => Array.isArray(value) ? value : [];

export const B61_BASELINE_SOURCE = Object.freeze({
  workbook: 'Bedford_VA_EHRM_PMIS_MASTER_v9.9.xlsx',
  sourceSheet: 'B61_Assessment',
  importBatchId: 'pmis-v9.9-b61-baseline-v2',
  schemaVersion: 2,
  sourceSystem: 'Legacy PMIS baseline assessment'
});

const rooms = [
  ['B13H-A', 17, 'Basement', '61A-400 / 61E-401 / 61T-100 / 61T-401 / 61T-604 / 61T-701'],
  ['124', 18, 'First', '61A-400 / 61E-402 / 61T-101 / 61T-401 / 61T-604 / 61T-701'],
  ['226', 19, 'Second', '61A-401 / 61E-402 / 61T-102 / 61T-401 / 61T-605 / 61T-702'],
  ['137 / 137A', 20, 'First', '61T-402 / 61T-606 / 61T-607 / 61R-900']
];

const groups = [
  { section: '2. ROOM READINESS', discipline: 'Room Readiness', columns: 'Walls / 1-hr Rating; Ceiling; Floor / SDC; Penetrations; Access Control; Clearances; Housekeeping; Overall', rows: [
    ['Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Basement TR; verify rated walls/open-to-deck conditions, door/security, floor finish, ladder rack/cable tray, future rack clearance, wall backing, and pathway entries.'],
    ['Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'First-level TR; verify rated construction, door hardware, ceiling/deck, rack/future rack clearances, wall backing, and riser/pathway entries.'],
    ['Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Second-level TR; verify rated construction, door hardware, ceiling/deck, rack/future rack clearances, wall backing, and riser/pathway entries.'],
    ['Existing / Verify', 'Existing / Verify', 'Existing / Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Verify', 'Existing demarc/server rooms; verify rack inventory, operational continuity, active circuits, access control, airflow and protection-in-place.']
  ] },
  { section: '3. FIRE PROTECTION', discipline: 'Fire Protection', columns: 'Sprinkler; Cage; Detector; Horn/Strobe; Extinguisher <75 ft; Firestop; Temp Firestop; Overall', rows: [
    ['Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify sprinkler modifications, fire alarm devices, clean-agent FEC within 75 ft, rated penetrations, and temporary firestopping.'],
    ['Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify sprinkler/fire alarm modifications, clean-agent FEC location, penetrations, cable tray/riser openings, and final UL firestop systems.'],
    ['Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify second-level TR sprinkler/fire alarm modifications, clean-agent FEC location, vertical riser penetrations, and firestopping.'],
    ['Verify','N/A','Verify','Verify','Verify','Verify','Verify','Verify','Existing demarc/server rooms may remain active; verify protection-in-place and fire/life-safety continuity.']
  ] },
  { section: '4. HVAC / COOLING', discipline: 'HVAC', columns: 'Dedicated Unit; Capacity Verified; Emergency Power; Controls / BACnet; Condensate Routed; High Temp Alarm; 24/7 Operation; Overall', rows: [
    ['IU-0-01 / CU-0-01','Pass','Pass','Pass','Verify','Verify','Verify','Verify','Dedicated split-system cooling with BACnet adapter; confirm capacity, emergency source, condensate, disconnect, controls, and alarms.'],
    ['IU-1-01 / CU-1-01','Verify','Verify','Verify','Verify','Verify','Verify','Verify','Confirm 24/7 operation, emergency/standby source and high-temperature alarm.'],
    ['IU-2-01 / CU-2-01','Verify','Verify','Verify','Verify','Verify','Verify','Verify','Confirm refrigerant route, condensate route, controls and alarm tie-in.'],
    ['Existing / Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify active equipment heat load, airflow, operational temperatures and protected existing cooling.']
  ] },
  { section: '5. ELECTRICAL / UPS', discipline: 'Electrical / UPS', columns: 'UPS Installed; UPS Size; PDU Installed; Rack Receptacles; Panel Assigned; Emergency Source; SPD / Labeling; Overall', rows: [
    ['Verify','5 kW / 208V rack UPS','Verify','Verify','B61-TRB13A / B61-TRB13B','Verify','Verify','Verify','Verify rack receptacles, UPS circuits, PDUs, panelboards, SPD devices and dedicated cooling power.'],
    ['Verify','5 kW / 208V rack UPS','Verify','Verify','B61-TR124A / B61-TR124B','Verify','Verify','Verify','Verify apparent room-name mismatch with RM137B rack receptacles in schedules.'],
    ['Verify','5 kW / 208V rack UPS','Verify','Verify','B61-TR226A / B61-TR226B','Verify','Verify','Verify','Verify source circuits, labels, rack receptacles, CU-2-01 and SPD requirements.'],
    ['Existing / Verify','Existing APC UPS/PDU','Existing / Verify','Verify','B61-TR137AA / B61-TR137AB / existing','Verify','Verify','Verify','Verify active sources and transition impact for existing rack and server equipment.']
  ] },
  { section: '6. TELECOMMUNICATIONS', discipline: 'Telecommunications', columns: 'Rack Installed; Ladder Tray; Fiber Installed; Grounding; Labeling; Testing; VA Acceptance; Overall', rows: [
    ['Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify','61T-701; 88 WAO total, 74 active ports, 129 scheduled ports, 142 with 10% allowance.'],
    ['Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify','61T-701; Room 124 rack, Fiber LIU, Cat6A patch panels, UPS/PDU and VA/OIT acceptance.'],
    ['Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify','61T-702; 109 WAO total, 126 active ports, 156 scheduled ports, 172 with 10% allowance.'],
    ['Existing / Verify','Existing / Verify','Existing / Verify','Verify','Verify','Verify','Verify','Verify','61T-402/606/607; protect active systems, coordinate cutover, preserve labels, and document equipment in service.']
  ] },
  { section: '7. SECURITY / PACS / CCTV', discipline: 'Security / PACS / CCTV', columns: 'PACS; Card Reader; Door Position; Electric Strike; CCTV; Motion Sensor; Integration; Overall', rows: [
    ['Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify','Telecom plans call for wall-mounted CCTV at TRs and PACS for TR doors; verify camera, controller and VMS/PACS integration.'],
    ['Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify TR door hardware, access control, CCTV camera, network door controller and integration.'],
    ['Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify','Verify second-level TR access control, CCTV camera, door hardware, and VMS/PACS integration.'],
    ['Existing / Verify','Existing / Verify','Existing / Verify','Existing / Verify','Verify','Existing / Verify','Verify','Verify','Verify existing security devices protected in place and any new recabling or integration scope.']
  ] }
];

function refsFromText(value) {
  return [...new Set(String(value || '').match(/\b61[A-Z]{1,3}-\d{3}[A-Z]?\b/g) || [])].map(sheetNumber => ({ type: 'drawing', sheetNumber, relationship: 'DIRECT', documentId: 'bedford-b61-drawings' }));
}

export function normalizeB61BaselineItem(item = {}) {
  const sourceRow = Number(item.sourceRow) || 0;
  const criterionKey = text(item.criterionName || item.criterion).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const key = [item.discipline, item.room, item.section, item.criterionIndex || criterionKey].map(value => text(value).toLowerCase().replace(/[^a-z0-9]+/g, '-')).join(':');
  const sourceValue = text(item.sourceValue);
  return {
    recordType: 'field-requirement', schemaVersion: B61_BASELINE_SOURCE.schemaVersion,
    recordId: `bedford:b61:baseline:${key}`,
    projectId: 'bedford', workspaceId: 'B61', buildingId: '61',
    title: text(item.criterionName || item.criterion),
    discipline: text(item.discipline), room: text(item.room), section: text(item.section), criterionName: text(item.criterionName || item.criterion),
    classification: 'BASELINE_REQUIREMENT', baselineCondition: sourceValue,
    currentCondition: 'NOT INSPECTED', scope: { type: 'workspace', workspaceId: 'B61', buildingId: '61', room: text(item.room) },
    criterion: text(item.criterion), sourceProvenance: { ...B61_BASELINE_SOURCE, sourceRow, sourceRange: `${item.sourceColumn || 'A'}${sourceRow}`, sourceCell: `${item.sourceColumn || 'A'}${sourceRow}`, legacyIdentifier: `B61_Assessment:${sourceRow}:${item.criterionIndex || criterionKey}`, rawValue: sourceValue, normalizedValue: sourceValue },
    relatedDrawings: [], supportingDrawings: refsFromText(`${item.drawingRefs || ''} ${item.criterion || ''}`).map(ref => ({ ...ref, relationship: 'ROOM-SUPPORTING' })), relatedSpecifications: [], relatedSubmittals: [], sourceHistory: [{ importBatchId: B61_BASELINE_SOURCE.importBatchId, sourceDocumentId: B61_BASELINE_SOURCE.workbook, sourceSheet: B61_BASELINE_SOURCE.sourceSheet, sourceRow, sourceRange: `${item.sourceColumn || 'A'}${sourceRow}`, raw: item, observedAt: '2026-09-18T00:00:00.000Z' }], missionEvents: []
  };
}

export function extractB61BaselineItems() {
  return groups.flatMap(group => group.rows.flatMap((values, index) => {
    const room = rooms[index];
    const criteria = group.columns.split('; ').filter(name => name !== 'Overall');
    return criteria.map((criterionName, criterionIndex) => normalizeB61BaselineItem({ section: group.section, discipline: group.discipline, room: room[0], sourceRow: room[1], drawingRefs: room[3], sourceColumn: String.fromCharCode(66 + criterionIndex), criterionIndex: criterionIndex + 1, criterionName, sourceValue: values[criterionIndex], criterion: values[values.length - 1] }));
  }));
}

export function reconcileB61Baseline(existing = [], incoming = extractB61BaselineItems()) {
  const prior = new Map(list(existing).map(item => [item.recordId, item]));
  return incoming.map(item => {
    const old = prior.get(item.recordId);
    return old ? { ...item, sourceHistory: [...list(old.sourceHistory), ...list(item.sourceHistory)], missionEvents: list(old.missionEvents), overrides: old.overrides || {} } : { ...item, overrides: {}, missionEvents: [] };
  });
}

export function b61BaselineClassificationSummary() {
  return { BASELINE_REQUIREMENT: groups.length * rooms.length * 7, BASELINE_EXISTING_CONDITION: 0, BASELINE_SCOPE_FACT: 0, DERIVED_VALUE: 0, PRESENTATION_ONLY: 0, UNKNOWN_REQUIRES_REVIEW: 0 };
}
