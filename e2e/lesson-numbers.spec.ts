import { test, expect, type Page } from "@playwright/test";
import { openQuestionsTab, part } from "./helpers";

/** Texts whose lesson number («6-1») is painted reversed («1-6»): its first digit is right of its last. */
async function reversedNumbers(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const left = (node: Node, i: number) => {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const box = range.getBoundingClientRect();
      return box.width ? box.left : null;
    };
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      for (const m of node.data.matchAll(/(?<![\w-])\d-\d(?![\w-])/g)) {
        const first = left(node, m.index);
        const last = left(node, m.index + 2);
        if (first !== null && last !== null && first > last) bad.push(node.parentElement?.textContent?.slice(0, 80) ?? node.data);
      }
    }
    return bad;
  });
}

const TERM2 = "g/secondary-2/programming-ai/term-2/";
const PAGES = [
  "dashboard/",
  part(),
  part("chapters/chapter-2/"),
  part("chapters/chapter-2/network-security-design/"),
  part("chapters/chapter-2/network-security-design/storyline/"),
  part("chapters/chapter-2/review/"),
  part("assessments/"),
  part("assessments/chapter-2/network-security-design/"),
  part("exams/"),
  part("glossary/"),
  part("simulators/"),
  TERM2,
  `${TERM2}chapters/chapter-6/`,
  `${TERM2}glossary/`,
];

test("lesson numbers read in the right order on every kind of page", async ({ page }) => {
  test.setTimeout(90_000);
  for (const url of PAGES) {
    await page.goto(url);
    await expect(page.locator("main, body").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await reversedNumbers(page), url).toEqual([]);
  }
  await page.goto(part("chapters/chapter-2/network-security-design/"));
  await openQuestionsTab(page, /التقييمات/);
  for (const tab of [/التقييمات/, /فهم/]) {
    await page.getByRole("tab", { name: tab }).click();
    await page.waitForLoadState("networkidle");
    expect(await reversedNumbers(page), String(tab)).toEqual([]);
  }
});
