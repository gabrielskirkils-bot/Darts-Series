import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

// Player hub (design 2026-12-06), anonymous side: every Me tab asks to log in, the old
// Settings address moved to Me → League, and private data never reaches anonymous users.

test("/settings redirects to Me → League, which asks anonymous users to log in", async ({ page }) => {
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/me\/league$/);
  await expect(page.getByText("Log in with your email")).toBeVisible();
  await page.getByRole("link", { name: "Log in" }).last().click();
  await expect(page).toHaveURL(/\/login\?next=%2Fme%2Fleague/);
});

for (const tab of ["/me", "/me/stats", "/me/matches", "/me/settings"]) {
  test(`${tab} shows the login card when logged out`, async ({ page }) => {
    await page.goto(tab);
    await expect(page.getByText("Log in with your email")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "My profile sections" })).toHaveCount(0);
  });
}

test("the header has no Settings link", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Settings" })).toHaveCount(0);
});

test("anonymous API users can't read join requests or phones", async () => {
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const join = await anon.from("join_requests").select("*");
  expect(join.data ?? []).toHaveLength(0);
  const phones = await anon.from("player_contacts").select("*");
  expect(phones.data ?? []).toHaveLength(0);
  const rpc = await anon.rpc("request_to_join", { p_name: "Probe", p_nickname: null, p_phone: null, p_photo: null });
  expect(rpc.error).not.toBeNull();
});
