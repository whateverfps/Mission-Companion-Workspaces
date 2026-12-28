// P6 and the lookahead contain Bedford calendar days, without a time zone.
const eastern = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
});
export function projectToday(now = new Date()) {
  const parts = Object.fromEntries(eastern.formatToParts(now).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export const day = value => String(value || '').slice(0, 10);
export const shiftDate = (value, n) => new Date(Date.parse(day(value)+'T12:00:00Z') + n*86400000).toISOString().slice(0,10);
const formatter = new Intl.DateTimeFormat('en-US', {month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
export function label(value) {
  const time = Date.parse(day(value)+'T12:00:00Z');
  return Number.isFinite(time) ? formatter.format(time) : 'Date unavailable';
}
export function range(row) {
  return day(row.start) === day(row.finish) ? label(row.start) : `${label(row.start)} – ${label(row.finish)}`;
}
