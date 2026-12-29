/**
 * Lesson numbers inside Arabic text. After an Arabic word the browser draws «4-1» as «1-4», so every
 * lesson number that follows Arabic text is wrapped in direction isolates (invisible characters that
 * also work in plain text, such as <option> labels). Pure and client-safe.
 */
const LRI = "\u2066";
const PDI = "\u2069";

/** One lesson number, for display next to Arabic text: `الدرس ${lessonNo(lesson.number)}`. */
export const lessonNo = (number: string) => `${LRI}${number}${PDI}`;

/**
 * Wraps the lesson numbers inside every string of a value (used on all generated data). Ids are left
 * alone, and so is a string that is nothing but a number: that is a key ("number": "4-1"), not text.
 */
export function isolateLessonNumbers<T>(value: T): T {
  if (typeof value === "string") {
    if (/^\d-\d$/.test(value) || value.startsWith("/")) return value;
    return value.replace(/(?<![\w\-\u2066])\d-\d(?![\w-])/g, (n) => lessonNo(n)) as T;
  }
  if (Array.isArray(value)) return value.map(isolateLessonNumbers) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, isolateLessonNumbers(v)])) as T;
  }
  return value;
}
