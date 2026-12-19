import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { fixture } from "./src/fixture";
import type { Store } from "./src/model";
const button = (p: Page, name: string | RegExp) =>
  p.getByRole("button", { name }).first();
const click = (p: Page, name: string | RegExp) => button(p, name).click();
const save = (p: Page) => click(p, "Save changes");
const state = (p: Page): Promise<Store> =>
  p.evaluate(() => JSON.parse(localStorage.getItem("icc.demo")!));
const seed = async (p: Page, s: Store) => {
  await p.evaluate(
    (x) => localStorage.setItem("icc.demo", JSON.stringify(x)),
    s,
  );
  await p.reload();
};
test.beforeEach(async ({ page: p }) => {
  await p.goto("./");
  await expect(p.locator("tbody tr")).toHaveCount(5);
});
test("AC02 retained phase remains visible after last project leaves it", async ({
  page: p,
}) => {
  const phase = p.getByLabel("Phase", { exact: true });
  await phase.selectOption("Ready for launch");
  await click(p, "Horizon Learning");
  await click(p, "Approve portal");
  await click(p, "Edit task");
  await p.locator("[name=status]").selectOption("In progress");
  await save(p);
  await click(p, "Back to portfolio");
  await expect(phase).toHaveValue("Ready for launch");
  await click(p, "Clear filters");
  await expect(p.locator("tbody tr")).toHaveCount(5);
});
test("AC03,05,06 task chain, reject invalid completion and add prerequisite", async ({
  page: p,
}) => {
  await click(p, "Juniper Logistics");
  await click(p, "Approve dispatch workflow");
  await click(p, "Edit task");
  await p.locator("[name=status]").selectOption("Complete");
  await save(p);
  await expect(p.getByRole("alert")).toContainText(
    "Validate route assignments",
  );
  await click(p, "Cancel");
  await click(p, /Validate route assignments · Not started/);
  await expect(p.locator("#taskp03")).toBeFocused();
  await click(p, /Import driver roster · In progress/);
  await expect(p.locator("#taskp02")).toBeFocused();
  await click(p, "Edit task");
  await p.locator("[name=deps][value=p00]").check();
  await save(p);
  await expect
    .poll(async () => (await state(p)).projects[0].tasks[2].deps)
    .toEqual(["p00", "p01"]);
  await click(p, "Timeline");
  await expect(p.getByText("Target launch", { exact: true })).toBeVisible();
});
test("AC04,07,12 two escalation episodes, completion and reopening", async ({
  page: p,
}) => {
  await click(p, /Overdue.*Approve payroll/);
  for (let episode = 0; episode < 2; episode++) {
    for (let n = episode === 0 ? 2 : 0; n < 4; n++) {
      await click(p, "Log follow-up (" + n + ")");
      await p.getByLabel("Follow-up note").fill("Reminder " + n);
      await click(p, "Log simulation");
    }
    const logs = (await state(p)).events.filter((e) => e.follow?.escalation);
    expect(logs).toHaveLength(episode + 1);
    if (!episode) {
      await click(p, "Edit task");
      await p.locator("[name=status]").selectOption("Complete");
      await save(p);
      await expect(button(p, "Log follow-up")).toHaveCount(0);
      await expect(p.locator(".summary")).toContainText("67%");
      await click(p, "Edit task");
      await p.locator("[name=status]").selectOption("In progress");
      await save(p);
      await expect(button(p, "Log follow-up (0)")).toBeVisible();
    }
  }
  await p.reload();
  await click(p, "Activity");
  await expect(p.getByText(/Manager escalation/)).toHaveCount(2);
});
test("AC04,10,11,13 optional blocker gates launch and resolution returns keyboard focus", async ({
  page: p,
}) => {
  const s = fixture(),
    c = s.projects[2];
  c.tasks[4].status = "Complete";
  c.issues[0].task = c.tasks[5].id;
  c.issues[0].resolution = "";
  c.issues[0].severity = "High";
  await seed(p, s);
  await click(p, "Cedarline Foods");
  await expect(button(p, "Mark launched")).toBeDisabled();
  await click(p, /^Blockers/);
  await button(p, "Resolve").focus();
  await p.keyboard.press("Enter");
  await p.getByLabel("Resolution reason").fill("  ");
  await save(p);
  await expect(p.getByRole("alert")).toBeVisible();
  await p.getByLabel("Resolution reason").fill("Verified new token");
  await save(p);
  await expect(button(p, "Mark launched")).toBeEnabled();
  const data = await state(p);
  expect(data.projects[2].tasks[5].status).toBe("Not started");
  expect(data.events[0].after).toContain("Verified new token");
  await expect(button(p, /^Blockers/)).toBeFocused();
});
test("AC14,15 date-only change, version recovery, exact reset", async ({
  page: p,
}) => {
  const s = fixture();
  await seed(p, s);
  await click(p, /Scenario date/);
  await p.locator("dialog input").fill("2026-12-19");
  await save(p);
  await p.reload();
  expect(await state(p)).toEqual({ ...s, date: "2026-12-19" });
  await expect(p.locator(".stat strong").nth(3)).toHaveText("3");
  await seed(p, { ...s, version: 99 } as unknown as Store);
  await click(p, "Restore sample");
  await click(p, "Cancel");
  expect((await state(p)).version).toBe(99);
  await click(p, "Restore sample");
  await click(p, /^Confirm$/);
  expect(await state(p)).toEqual(s);
});
test("AC16 keyboard focus, responsive widths, dialog and detail accessibility", async ({
  page: p,
  browserName,
}) => {
  for (const width of [320, 375, 768, 1024, 1280, 1440]) {
    await p.setViewportSize({ width, height: 800 });
    expect
      .soft(
        await p.evaluate(() => document.documentElement.scrollWidth),
        String(width),
      )
      .toBeLessThanOrEqual(width);
  }
  await button(p, "Juniper Logistics").focus();
  await p.keyboard.press("Enter");
  await button(p, "Import driver roster").focus();
  await p.keyboard.press("Enter");
  const scan = async () => {
    if (browserName === "chromium") {
      const a = await new AxeBuilder({ page: p }).analyze();
      expect
        .soft(a.violations.map((v) => [v.id, v.nodes[0].target]))
        .toEqual([]);
    }
  };
  await scan();
  await button(p, "Edit task").focus();
  await p.keyboard.press("Enter");
  await scan();
  await p.keyboard.press("Escape");
  await expect(button(p, "Edit task")).toBeFocused();
  await click(p, "View blockers");
  await scan();
});
test("AC01,04,09,13 real-time changes across views and closed projects", async ({
  page: p,
}) => {
  const s = fixture(),
    m = s.projects[1];
  m.tasks[4].required = m.tasks[5].required = false;
  m.tasks[4].mid = m.tasks[5].mid;
  await seed(p, s);
  await click(p, /Overdue.*Approve payroll/);
  await click(p, "Edit task");
  await p.locator("[name=status]").selectOption("Complete");
  await save(p);
  await expect(p.locator(".summary")).toContainText("Ready for launch");
  await expect(p.locator(".summary")).toContainText("On track");
  await expect(
    p.locator(".band").filter({ hasText: "Validation" }),
  ).toContainText("1/1 complete");
  await click(p, "Back to portfolio");
  await expect(p.locator(".item").filter({ hasText: "Meridian" })).toHaveCount(
    0,
  );
  await expect(p.locator(".stat strong")).toHaveText(["5", "0", "1", "1", "3"]);
  await click(p, "Meridian Works");
  await click(p, "Mark launched");
  await p.keyboard.press("Escape");
  expect((await state(p)).projects[1].life).toBe("Active");
  await click(p, "Mark launched");
  await click(p, /^Confirm$/);
  await click(p, "Portfolio");
  await expect(p.locator(".stat strong")).toHaveText(["4", "0", "1", "1", "2"]);
  await click(p, "Juniper Logistics");
  await click(p, "Archive");
  await click(p, /^Confirm$/);
  await click(p, "Portfolio");
  await expect(p.locator(".stat strong")).toHaveText(["3", "0", "0", "0", "1"]);
  await expect(p.locator(".item")).toHaveCount(0);
  const events = (await state(p)).events;
  expect(events.slice(0, 3).map((x) => x.action)).toEqual([
    "Archive project",
    "Mark launched",
    "Edit task",
  ]);
  expect(events[2].before).toContain("In progress");
  expect(events[2].after).toContain("Complete");
});
test("AC03,05,11 duplicate names identify distinct dependencies and completed work is excluded from blockers", async ({
  page: p,
}) => {
  const s = fixture(),
    c = s.projects[2];
  c.tasks[0].title = c.tasks[1].title = "Review";
  await seed(p, s);
  await click(p, "Cedarline Foods");
  await click(p, "Map storage zones");
  await click(p, "Edit task");
  await p.locator("[value=p21]").uncheck();
  await p.locator("[value=p20]").check();
  await save(p);
  await expect(p.locator("dialog")).toHaveCount(0);
  const data = await state(p);
  expect(data.projects[2].tasks[2].deps).toEqual(["p20"]);
  expect(data.events[0].before).not.toBe(data.events[0].after);
  await click(p, /^Blockers/);
  await click(p, "Add blocker");
  await expect(p.locator("[name=task] option")).toHaveCount(2);
});
test("AC03,15 invalid form and simulated quota error leave data intact", async ({
  page: p,
}) => {
  const s = fixture();
  await seed(p, s);
  await click(p, "Juniper Logistics");
  await click(p, "Edit project");
  await p.locator("[name=client]").fill("  ");
  await save(p);
  await expect(p.getByRole("alert")).toBeVisible();
  await p.locator("[name=client]").fill("New depot");
  await p.locator("[name=launch]").fill("");
  await save(p);
  expect(
    await p
      .locator("[name=launch]")
      .evaluate((x: HTMLInputElement) => x.validity.valueMissing),
  ).toBe(true);
  await p.locator("[name=launch]").fill("2027-01-01");
  await p.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("No space", "QuotaExceededError");
    };
  });
  await save(p);
  await expect(p.getByRole("alert")).toContainText("storage");
  await p.reload();
  expect(await state(p)).toEqual(s);
});
