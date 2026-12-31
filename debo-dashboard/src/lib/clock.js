// Single source of truth for "today" in the dashboard.
//
// We deliberately read the *runtime* clock (the browser's `Date`) instead of
// hardcoding a build date: a hardcoded date goes stale the moment it is
// committed, which is exactly how the /forms page ended up showing closed
// calls (Binário, 2026-12-29) as if they were still open.
//
// Escape hatch: set `VITE_TODAY=YYYY-MM-DD` to freeze the clock (useful for
// previews/screenshots of a past or future day).

const OVERRIDE = import.meta?.env?.VITE_TODAY;

function startOfDay(d) {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function parseDeadline(value) {
  if (!value) return null;
  // Accept "YYYY-MM-DD" or a full ISO timestamp.
  const d = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Today, as a YYYY-MM-DD string (local timezone). */
export function todayISO() {
  if (OVERRIDE) return String(OVERRIDE).slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

/** Today, as a Date at local midnight. */
export function today() {
  return startOfDay(OVERRIDE ? new Date(`${OVERRIDE}T00:00:00`) : new Date());
}

/** French human label, e.g. "31 déc. 2026". */
export function todayLabel() {
  return today().toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Where a deadline stands relative to today.
 * @returns {{state: "none"|"closed"|"today"|"soon"|"open", days: number|null}}
 */
export function deadlineState(deadline) {
  const dl = parseDeadline(deadline);
  if (!dl) return { state: "none", days: null };
  const days = Math.round((startOfDay(dl) - today()) / 86400000);
  if (days < 0) return { state: "closed", days };
  if (days === 0) return { state: "today", days };
  if (days <= 7) return { state: "soon", days };
  return { state: "open", days };
}

/** Short badge text for a deadline state. */
export function deadlineBadge({ state, days }) {
  if (state === "closed") return `FERMÉ · J+${Math.abs(days)}`;
  if (state === "today") return "AUJOURD'HUI · dernier jour";
  if (state === "soon") return `J-${days}`;
  return null;
}
