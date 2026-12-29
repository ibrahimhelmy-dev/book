/**
 * Puts each exported page's content in place in its HTML.
 *
 * `src/app/loading.tsx` wraps every page in a Suspense boundary, so the static export streams it as
 * skeleton + hidden content + a script that swaps the two. React delays that swap to about 2.3 s after
 * the page starts, and the visitor looks at a skeleton although the content has already arrived. Doing
 * the same swap at build time shows the content on the first paint; the skeleton still appears during
 * client-side navigation. The result is the DOM React's own script produces, so hydration is unchanged.
 *
 * A page that does not match the expected markup exactly (e.g. after a React upgrade) is left as it is.
 */
import fs from 'fs';
import path from 'path';

const PENDING = '<!--$?--><template id="B:0"></template>';
const BOUNDARY_END = '<!--/$-->';
const HIDDEN = '<div hidden id="S:0">';
const SCRIPT_START = '</div><script>$RB=[];$RV=';
const SCRIPT_END = '$RC("B:0","S:0")</script>';

const count = (text, part) => text.split(part).length - 1;

/** The page with its content in place, or null when the markup is not the expected one. */
export function revealContent(html) {
  if (![PENDING, HIDDEN, SCRIPT_START, SCRIPT_END].every((part) => count(html, part) === 1)) return null;
  if (html.includes('id="B:1"') || html.includes('id="S:1"')) return null;

  const start = html.indexOf(PENDING);
  const end = html.indexOf(BOUNDARY_END, start);
  const hidden = html.indexOf(HIDDEN);
  const script = html.indexOf(SCRIPT_START);
  const scriptEnd = html.indexOf(SCRIPT_END) + SCRIPT_END.length;
  if (!(start < end && end < hidden && hidden < script && script < scriptEnd)) return null;
  // The skeleton must hold no boundary of its own, or `end` would not be this boundary's end
  if (html.slice(start + PENDING.length, end).includes('<!--$')) return null;

  const content = html.slice(hidden + HIDDEN.length, script);
  return `${html.slice(0, start)}<!--$-->${content}${html.slice(end, hidden)}${html.slice(scriptEnd)}`;
}

/** Rewrites every page of the export in `outDir`. */
export function revealAll(outDir) {
  const pages = fs.readdirSync(outDir, { recursive: true }).map(String).filter((f) => f.endsWith('.html'));
  let changed = 0;
  const skipped = [];
  for (const rel of pages) {
    const file = path.join(outDir, rel);
    const html = fs.readFileSync(file, 'utf8');
    if (!html.includes('id="B:0"')) continue;
    const next = revealContent(html);
    if (next === null) skipped.push(rel);
    else {
      fs.writeFileSync(file, next);
      changed++;
    }
  }
  return { changed, skipped };
}
