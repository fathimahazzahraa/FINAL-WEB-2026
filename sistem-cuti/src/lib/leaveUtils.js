export function calculateWorkingDays(startDateStr, endDateStr, isHalfDay = false) {
  if (!startDateStr || !endDateStr) return 0;

  const start = new Date(`${startDateStr}T00:00:00`);
  const end = new Date(`${endDateStr}T00:00:00`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }

  if (isHalfDay) {
    if (startDateStr !== endDateStr) return -1;
    const day = start.getDay();
    if (day === 0 || day === 6) return 0;
    return 0.5;
  }

  let count = 0;
  const current = new Date(start);
  while (current <= end) {
    const day = current.getDay();
    if (day !== 0 && day !== 6) {
      count += 1;
    }
    current.setDate(current.getDate() + 1);
  }
  return count;
}

export function getTenureMonths(joinDateStr) {
  if (!joinDateStr) return 0;
  const join = new Date(joinDateStr);
  const now = new Date();
  const months = (now.getFullYear() - join.getFullYear()) * 12 + (now.getMonth() - join.getMonth());
  return now.getDate() < join.getDate() ? months - 1 : months;
}

export function generateRequestCode() {
  const now = new Date();
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `LV-${ymd}-${rand}`;
}