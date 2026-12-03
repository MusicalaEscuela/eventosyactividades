// Colombia uses UTC−05:00 throughout the year.
export function teacherOpeningDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const current = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(current.getTime()) || current.toISOString().slice(0, 10) !== value) return null;
  const day = current.getUTCDate();
  current.setUTCDate(0);
  current.setUTCDate(Math.min(day, current.getUTCDate()));
  return new Date(current.toISOString().slice(0, 10) + 'T00:00:00-05:00');
}
