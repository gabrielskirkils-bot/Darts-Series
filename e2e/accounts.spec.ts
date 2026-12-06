import { expect, test } from "@playwright/test";

// Phases 4–6 and invites, anonymous side: nothing to do without logging in, nothing leaks.

test("an unknown invite code explains what to do", async ({ page }) => {
  await page.goto("/join/SAL-NOPE00");
  await expect(page.getByText("This invite code doesn't work any more")).toBeVisible();
  await expect(page.getByRole("button", { name: /link me/ })).toHaveCount(0);
});

test("creating an event asks anonymous users to log in", async ({ page }) => {
  await page.goto("/e/new");
  await expect(page.getByText("Creating events is for organizers")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create event" })).toHaveCount(0);
});

test("an unknown event shows not found", async ({ page }) => {
  await page.goto("/e/00000000-0000-0000-0000-000000000000");
  await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible();
});

test("my profile asks anonymous users to log in", async ({ page }) => {
  await page.goto("/me");
  await expect(page.getByText("Log in with your email to link your player profile.")).toBeVisible();
  await expect(page.getByRole("button", { name: /notifications/i })).toHaveCount(0);
});

test("the reminder job refuses calls without the secret", async ({ request }) => {
  expect((await request.get("/api/push/reminders")).status()).toBe(401);
  expect((await request.get("/api/push/reminders", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);
});

test("the service worker is served fresh", async ({ request }) => {
  const res = await request.get("/sw.js");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-cache");
});

test("an unknown event calendar file is not found", async ({ request }) => {
  expect((await request.get("/e/00000000-0000-0000-0000-000000000000/calendar")).status()).toBe(404);
});
