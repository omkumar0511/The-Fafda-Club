export const IST_TIMEZONE = "Asia/Kolkata";

export function getISTNow() {
  const now = new Date();
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (parts, type) => parts.find((p) => p.type === type)?.value || "00";
  const year = get(dateParts, "year");
  const month = get(dateParts, "month");
  const day = get(dateParts, "day");
  const hour = Number(get(timeParts, "hour")) % 24;
  const minute = Number(get(timeParts, "minute"));

  return {
    date: `${year}-${month}-${day}`,
    time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    minutes: hour * 60 + minute,
  };
}

export function isValidDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function parseSlotRangeMinutes(slot) {
  const match = /^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/.exec(String(slot || "").trim());
  if (!match) return null;
  const start = Number(match[1]) * 60 + Number(match[2]);
  const end = Number(match[3]) * 60 + Number(match[4]);
  if (start >= end || end > 24 * 60) return null;
  return { start, end };
}

export function isSlotPastIST(dateStr, slot) {
  const now = getISTNow();
  if (dateStr < now.date) return true;
  if (dateStr > now.date) return false;
  const range = parseSlotRangeMinutes(slot);
  if (!range) return true;
  return range.end <= now.minutes;
}
