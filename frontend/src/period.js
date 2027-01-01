export function localDate(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export const today = () => localDate(new Date());

export function monthPeriod(value = today()) {
  const [year, month] = value.slice(0, 7).split('-').map(Number);
  return {
    start: localDate(new Date(year, month - 1, 1, 12)),
    end: localDate(new Date(year, month, 0, 12)),
  };
}

export function presetPeriod(preset) {
  const now = new Date();
  if (preset === 'last') return monthPeriod(localDate(new Date(now.getFullYear(), now.getMonth() - 1, 1, 12)));
  if (preset === 'year') return { start: now.getFullYear() + '-01-01', end: now.getFullYear() + '-12-31' };
  return monthPeriod();
}

export function samePeriod(a, b) {
  return a.start === b.start && a.end === b.end;
}

export function dateLabel(value, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
  return new Date(value + 'T12:00:00').toLocaleDateString('en-US', options);
}

export function periodLabel(period) {
  return dateLabel(period.start) + ' – ' + dateLabel(period.end);
}

export function dayNumber(value) {
  const [year, month, day] = value.split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / 86400000);
}

export function dayString(day) {
  return new Date(day * 86400000).toISOString().slice(0, 10);
}

export function periodQuery(period) {
  return 'start_date=' + encodeURIComponent(period.start) + '&end_date=' + encodeURIComponent(period.end);
}
