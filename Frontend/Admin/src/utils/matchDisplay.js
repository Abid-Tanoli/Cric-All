export const PKT_TIME_ZONE = "Asia/Karachi";

export const formatMatchDate = (date, options = { month: "short", day: "numeric" }) =>
  new Date(date).toLocaleDateString("en-US", { ...options, timeZone: PKT_TIME_ZONE });

export const formatMatchTime = (date) =>
  `${new Date(date).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: PKT_TIME_ZONE,
  })} PKT`;

export const matchDateKey = (date) => {
  const parsedDate = new Date(date);
  if (!Number.isFinite(parsedDate.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: PKT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(parsedDate);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

export const teamDisplayName = (team) => {
  if (team?.shortName?.trim()) return team.shortName;
  return (team?.name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
};
