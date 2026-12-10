export function formatClock(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "--:--";
  }

  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);
}

export function formatAgeShort(value: string | Date, now = new Date()): string {
  const elapsedSeconds = elapsedSecondsSince(value, now);
  if (elapsedSeconds === null || elapsedSeconds < 60) {
    return "now";
  }
  if (elapsedSeconds < 60 * 60) {
    return `${Math.floor(elapsedSeconds / 60)}m`;
  }
  if (elapsedSeconds < 24 * 60 * 60) {
    return `${Math.floor(elapsedSeconds / (60 * 60))}h`;
  }
  return `${Math.floor(elapsedSeconds / (24 * 60 * 60))}d`;
}

export function formatAgeLabel(value: string | Date, now = new Date()): string {
  const elapsedSeconds = elapsedSecondsSince(value, now);
  if (elapsedSeconds === null || elapsedSeconds < 60) {
    return "just now";
  }
  if (elapsedSeconds < 60 * 60) {
    const minutes = Math.floor(elapsedSeconds / 60);
    return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  }
  if (elapsedSeconds < 24 * 60 * 60) {
    const hours = Math.floor(elapsedSeconds / (60 * 60));
    return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  }
  const days = Math.floor(elapsedSeconds / (24 * 60 * 60));
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

function elapsedSecondsSince(value: string | Date, now: Date): number | null {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime()) || Number.isNaN(now.getTime())) {
    return null;
  }
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));
}
