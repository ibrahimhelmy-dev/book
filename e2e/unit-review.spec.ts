import { test, expect } from "@playwright/test";
import { part, trackPageErrors, trackRequests } from "./helpers";

const REVIEW = part("chapters/chapter-4/review/");
const isQuestions = (url: string) => /\/unit-reviews\/chapter-4-questions\.json/.test(url);

test("the chapter page leads to the unit review, which loads no questions", async ({ page }) => {
  const errs = trackPageErrors(page);
  const requests = trackRequests(page);
  await page.goto(part("chapters/chapter-4/"));
  await page.getByRole("link", { name: /مراجعة الوحدة وربط الدروس/ }).click();
  await expect(page).toHaveURL(/chapters\/chapter-4\/review\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("مراجعة الوحدة 4");
  await page.waitForLoadState("networkidle");
  expect(requests.filter(isQuestions)).toEqual([]);
  errs.assertNone();
});

test("the unit bank offers the linking questions as their own kind, filtered by link", async ({ page }) => {
  const errs = trackPageErrors(page);
  await page.goto(part("chapters/chapter-4/"));
  await page.getByRole("button", { name: /بنك أسئلة الوحدة \(215 سؤالًا\)/ }).click();
  const kind = page.getByLabel("النوع");
  await expect(kind).toContainText("كل الأنواع (215)");
  await expect(kind).toContainText("ربط الدروس (60)");
  await expect(page.getByLabel("محور الربط")).toHaveCount(0);

  await page.getByLabel("الدرس").selectOption("lesson-4-1");
  await kind.selectOption("unit_link");
  await expect(page.getByText(/سؤال 1 من 60/).first()).toBeVisible();
  await page.getByLabel("محور الربط").selectOption("link-2");
  await expect(page.getByText(/سؤال 1 من 10/).first()).toBeVisible();

  // Any other kind leaves them out and brings the lesson filter back.
  await kind.selectOption("mcq");
  await expect(page.getByLabel("محور الربط")).toHaveCount(0);
  await expect(page.getByLabel("الدرس")).toHaveValue("all");
  errs.assertNone();
});

test("a link's button on the review opens the bank on its own questions", async ({ page }) => {
  const errs = trackPageErrors(page);
  await page.goto(REVIEW);
  await page.getByRole("link", { name: /أسئلة محور .* \(10\)/ }).nth(2).click();
  await expect(page).toHaveURL(/chapters\/chapter-4\/#unit-bank-link-3$/);
  await expect(page.getByLabel("محور الربط")).toHaveValue("link-3");
  await expect(page.getByLabel("محور الربط")).toBeInViewport();
  await expect(page.getByText(/سؤال 1 من 10/).first()).toBeVisible();

  // The same address opened directly (shared link, reload) does the same.
  await page.reload();
  await expect(page.getByLabel("محور الربط")).toHaveValue("link-3");
  errs.assertNone();
});

const TERM2 = "g/secondary-2/programming-ai/term-2/";
const ALL_REVIEWS = [
  ...[1, 2, 3, 4].map((n) => part(`chapters/chapter-${n}/review/`)),
  ...[5, 6, 7].map((n) => `${TERM2}chapters/chapter-${n}/review/`),
];

test("every unit has a review that fits a phone", async ({ page }) => {
  for (const url of ALL_REVIEWS) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("مراجعة الوحدة");
    await expect(page.getByRole("link", { name: /أسئلة محور .* \(10\)/ })).toHaveCount(6);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, url).toBeLessThanOrEqual(0);
  }
});

test("a unit with no other bank offers the linking questions alone, filtered by link", async ({ page }) => {
  const errs = trackPageErrors(page);
  await page.goto(`${TERM2}chapters/chapter-6/`);
  await page.getByRole("button", { name: /بنك أسئلة الوحدة \(60 سؤالًا\)/ }).click();
  await expect(page.getByText(/سؤال 1 من 60/).first()).toBeVisible();
  await page.getByLabel("محور الربط").selectOption("link-4");
  await expect(page.getByText(/سؤال 1 من 10/).first()).toBeVisible();
  errs.assertNone();
});

test("the lessons index links to the review of units that have one", async ({ page }) => {
  await page.goto(part("chapters/chapter-4/"));
  await page.getByRole("button", { name: "القائمة" }).click();
  await page.getByRole("button", { name: /فهرس المنهج والدروس/ }).click();
  await page.getByRole("link", { name: "مراجعة الوحدة 4 وربط الدروس" }).click();
  await expect(page).toHaveURL(/chapters\/chapter-4\/review\/$/);
});
