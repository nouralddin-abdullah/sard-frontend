// A badge's first and last day in its form, and in words. A day alone is enough: it begins with the start of the day, and
// ends with its end; an hour can be said too. The server keeps instants (UTC); the form is in this computer's time. An end
// is the moment from which nothing counts any more, so «the end of the 31st» is stored as the first moment of the 1st, and
// read back as the 31st.

const pad = (number) => String(number).padStart(2, "0");

const NONE = { day: "", time: "" };

const isFirstMoment = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() === date.getTime();

const dayBefore = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);

const dayText = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const dateOf = (iso) => {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

/** A stored instant as the form's two fields: { day: "2027-01-31", time: "18:30" or "" }. `isEnd` for the last day. */
export const partsOf = (iso, isEnd) => {
  const date = dateOf(iso);
  if (!date) return { ...NONE };
  if (isFirstMoment(date)) return { day: dayText(isEnd ? dayBefore(date) : date), time: "" };
  return { day: dayText(date), time: `${pad(date.getHours())}:${pad(date.getMinutes())}` };
};

/** What the two fields say, as an instant; null for an empty day. `was`: the stored one, kept to the second if untouched. */
export const instantOf = ({ day, time }, isEnd, was = null) => {
  if (!day) return null;
  const before = partsOf(was, isEnd);
  if (was && before.day === day && before.time === time) return was;
  const [year, month, date] = day.split("-").map(Number);
  const [hour, minute] = time ? time.split(":").map(Number) : [0, 0];
  return new Date(year, month - 1, date + (isEnd && !time ? 1 : 0), hour, minute).toISOString();
};

const YEARS = [2000, 2100];

/**
 * What is wrong with the two fields, as a string's name (admin.badges.problems.*), or null. `half`: which of them are only
 * partly typed, which the browser gives as empty (halfTyped): never taken for an empty one.
 */
export const partsProblem = ({ day, time }, half = {}) => {
  const typed = /^(\d{4})-(\d\d)-(\d\d)$/.exec(day);
  if (half.day || (day && !typed)) return "day";
  if (typed && !(Number(typed[1]) >= YEARS[0] && Number(typed[1]) <= YEARS[1])) return "year";
  // A day that no month has, from a browser without a date field of its own.
  if (typed && dayText(new Date(Number(typed[1]), Number(typed[2]) - 1, Number(typed[3]))) !== day) return "day";
  if (half.time || (time && !/^([01]\d|2[0-3]):[0-5]\d(:\d\d)?$/.test(time))) return "time";
  return time && !day ? "dayMissing" : null;
};

/**
 * The fields of a form that are only partly typed, by their names (`data-part`: "starts.day", …). A date field that isn't
 * whole has no value, as an empty one, and says so in its validity alone.
 */
export const halfTyped = (form) => {
  const half = {};
  for (const input of form?.querySelectorAll("input[data-part]") ?? []) {
    if (!input.validity?.badInput) continue;
    const [field, part] = input.dataset.part.split(".");
    (half[field] ??= {})[part] = true;
  }
  return half;
};

/** What is still half typed of what was (both as halfTyped gives them): nothing new is said of a field she is busy with. */
export const stillHalf = (was, now) =>
  Object.fromEntries(
    Object.entries(was)
      .map(([field, parts]) => [field, Object.fromEntries(Object.keys(parts).filter((part) => now[field]?.[part]).map((part) => [part, true]))])
      .filter(([, parts]) => Object.keys(parts).length > 0)
  );

/** A stored instant for a sentence: { date } of a whole day (for an end, the last one), or { date, hasTime: true }. */
export const momentOf = (iso, isEnd) => {
  const date = dateOf(iso);
  if (!date) return null;
  return isFirstMoment(date) ? { date: isEnd ? dayBefore(date) : date, hasTime: false } : { date, hasTime: true };
};
