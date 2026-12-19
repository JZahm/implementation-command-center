import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const btn = (p: Page, name: string | RegExp) =>
  p.getByRole("button", { name }).first();
const click = (p: Page, name: string | RegExp) =>
  btn(p, name).click({ timeout: 3500 });
const save = (p: Page) => click(p, "Save changes");
test.beforeEach(async ({ page: p }) => {
  await p.goto("./");
  await expect(p.getByText("Portfolio overview")).toBeVisible();
});
test("filters, date and reset", async ({ page: p }) => {
  const rows = p.locator("tbody tr");
  await expect(rows).toHaveCount(5);
  await p.getByLabel("Search projects").fill("merid");
  await expect(rows).toHaveCount(1);
  await p.getByLabel("Health").selectOption("Blocked");
  await click(p, "Clear filters");
  await p.getByLabel("Phase", { exact: true }).selectOption("Ready for launch");
  await expect(rows).toHaveCount(1);
  await p.getByLabel("Phase", { exact: true }).selectOption("");
  await p.getByLabel("Owner").selectOption("Maya Chen");
  await expect(rows).toHaveCount(2);
  await p.getByLabel("Owner").selectOption("");
  await p.getByLabel("Sort projects").selectOption("Most unresolved");
  await expect(rows.first()).toContainText("Brookfield");
  await click(p, /Scenario date/);
  await p.locator("dialog input").fill("2026-12-28");
  await save(p);
  await expect(p.locator(".stat").nth(4)).toContainText("2");
  await click(p, "Reset demo");
  await p.keyboard.press("Escape");
  await expect(btn(p, /Dec 28/)).toBeVisible();
  await click(p, "Reset demo");
  await click(p, "Confirm");
  await expect(btn(p, /Dec 18/)).toBeVisible();
});
test("block, resolve, edit and persist", async ({ page: p }) => {
  await click(p, /High blocker/);
  await click(p, "Edit task");
  await p.locator("[name=status]").selectOption("Complete");
  await save(p);
  await expect(p.getByRole("alert")).toContainText("Missing driver IDs");
  await p.keyboard.press("Escape");
  await click(p, "View blockers");
  await click(p, "Resolve");
  await p.getByLabel("Resolution reason").fill("Roster corrected");
  await save(p);
  await click(p, "Work plan");
  await click(p, "Edit task");
  await p.locator("[name=status]").selectOption("Complete");
  await save(p);
  await p.reload();
  await expect(p.locator("tr").filter({ hasText: "Juniper" })).toContainText(
    "50%",
  );
});
test("one escalation and history", async ({ page: p }) => {
  await click(p, /Overdue.*Approve payroll/);
  for (let i = 2; i <= 3; i++) {
    await click(p, "Log follow-up (" + i + ")");
    await p.getByLabel("Follow-up note").fill("Review requested");
    await click(p, "Log simulation");
  }
  await click(p, "Activity");
  await expect(p.getByText(/Manager escalation/)).toHaveCount(1);
});
test("keyboard, creation, lifecycle", async ({ page: p }) => {
  await btn(p, "New project").focus();
  await p.keyboard.press("Enter");
  await expect(p.getByLabel("Client", { exact: true })).toBeFocused();
  await p.keyboard.type("Fern");
  await p.keyboard.press("Tab");
  await p.keyboard.type("Pilot");
  await p.keyboard.press("Enter");
  await expect(btn(p, "Mark launched")).toBeDisabled();
  await click(p, "Add task");
  await p.getByLabel("Task title").fill("Verify scope");
  await p.locator("[name=status]").selectOption("Complete");
  await save(p);
  await click(p, "Mark launched");
  await click(p, "Cancel");
  await click(p, "Mark launched");
  await click(p, "Confirm");
  await click(p, "Fern");
  await click(p, "Reopen project");
  await click(p, "Confirm");
  await expect(btn(p, "Fern")).toBeVisible();
});
test("recovery", async ({ page: p }) => {
  await p.evaluate(() => localStorage.setItem("icc.demo", "{"));
  await p.reload();
  await click(p, "Restore sample");
  await click(p, "Confirm");
  await expect(p.locator("tbody tr")).toHaveCount(5);
});
test("mobile and accessibility", async ({ page: p }, info) => {
  if (info.project.name === "chrome") {
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.screenshot({ path: info.outputPath("dashboard.png") });
    const a = await new AxeBuilder({ page: p }).analyze();
    expect.soft(a.violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
  }
  await p.setViewportSize({ width: 375, height: 800 });
  for (let step of [
    "Juniper Logistics Fleet",
    "Import driver roster",
    "Edit task",
    "Cancel",
  ]) {
    await expect
      .poll(() => p.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(375);
    await click(p, step);
  }
});
test("dependencies and audit", async ({ page: p }) => {
  await click(p, "Cedarline Foods");
  await click(p, "Review warehouse codes");
  await click(p, "Edit task");
  await p.getByLabel("Approve count variance").check();
  await save(p);
  await expect(p.getByRole("alert")).toContainText("Circular");
  await p.getByLabel("Approve count variance").uncheck();
  await p.locator("[name=status]").selectOption("In progress");
  await save(p);
  await expect(p.getByRole("alert")).toContainText("Reopen");
  await click(p, "Cancel");
  await click(p, "Publish training guide");
  await click(p, "Edit task");
  await p.getByLabel("Approve count variance").uncheck();
  await p.locator("[name=owner]").selectOption("1");
  await p.locator("[name=due]").fill("2026-12-26");
  await save(p);
  await click(p, "Activity");
  await expect(p.getByText("Reopen rejected")).toBeVisible();
  await expect(p.getByText(/2026-12-26/)).toBeVisible();
});
test("project and blocker edits", async ({ page: p }) => {
  await click(p, "Brookfield Creative");
  await click(p, "Edit project");
  await p.getByLabel("Project name").fill("Design hub");
  await save(p);
  await expect(
    p.locator(".heading").getByText("Design hub", { exact: true }),
  ).toBeVisible();
  await click(p, "Schedule discovery");
  await click(p, "Add blocker");
  await p.getByLabel("Issue", { exact: true }).fill("Access missing");
  await p.getByLabel("Next action", { exact: true }).fill("Request access");
  await save(p);
  await click(p, "View blockers");
  await click(p, "Edit blocker");
  await p.locator("[name=severity]").selectOption("High");
  await save(p);
  await expect(p.getByText("High", { exact: true })).toBeVisible();
  await click(p, "Archive");
  await click(p, "Confirm");
  await expect(btn(p, "Brookfield Creative")).toBeVisible();
});
test("offline copy in Chrome", async ({ page: p }, info) => {
  test.skip(info.project.name !== "chrome", "File origins vary by engine");
  const { pathToFileURL } = await import("node:url");
  await p.goto(pathToFileURL(process.cwd() + "/Command-Center.html").href);
  await expect(p.locator("tbody tr")).toHaveCount(5);
  await click(p, "Reset demo");
  await click(p, "Confirm");
  await expect(p.locator("dialog")).toHaveCount(0);
});
test("no outgoing requests during simulation and reset", async ({
  page: p,
}) => {
  const urls: string[] = [];
  p.on("request", (r) => urls.push(r.url()));
  await click(p, /Overdue.*Approve payroll/);
  await click(p, "Log follow-up (2)");
  await p.getByLabel("Follow-up note").fill("Demo");
  await click(p, "Log simulation");
  await click(p, "Reset demo");
  await click(p, "Confirm");
  await expect(p.locator("tbody tr")).toHaveCount(5);
  expect(urls).toEqual([]);
});
