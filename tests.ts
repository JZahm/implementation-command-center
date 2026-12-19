import test from "node:test";
import assert from "node:assert/strict";
import { fixture, date } from "./src/fixture";
import { restore } from "./src/storage";
import {
  validate,
  assess,
  week,
  validDate,
  overdue,
  queue,
  follow,
  count,
  transition,
  finished,
} from "./src/domain";
function setup() {
  const s = fixture(),
    [p, m, c, h, b, n] = s.projects;
  return { s, p, m, c, h, b, n, d: s.date, t: p.tasks[2] };
}
test("AC01,09 portfolio", () => {
  const { s, d, h } = setup();
  validate(s);
  const active = s.projects.filter((p) => p.life === "Active"),
    a = active.map((p) => assess(p, d));
  assert.deepEqual(
    a.map((x) => x.health),
    ["Blocked", "At risk", "On track", "On track", "Not assessed"],
  );
  assert.equal(a.filter((x) => x.soon).length, 3);
  assert.equal(a.flatMap((x) => x.open).filter((t) => overdue(t, d)).length, 2);
  assert.equal(queue(s.projects, d).length, 5);
  assert(assess(h, d).ready);
});
test("AC08,14 calendar", () => {
  const { d, t, m } = setup();
  assert.equal(week("2028-02-25"), "2028-03-03");
  assert.equal(week("2026-12-31"), "2027-01-07");
  assert(!validDate("2026-02-29"));
  assert(!overdue(t, t.due));
  m.launch = date("25");
  assert(assess(m, d).soon);
  m.launch = date("26");
  assert(!assess(m, d).soon);
  assert.equal(assess(m, date("16")).health, "On track");
  assert.equal(assess(m, date("19")).health, "At risk");
});
test("AC05–07 graph and invalidation", () => {
  const { s, p, t, c } = setup();
  for (const id of [t.id, "p04", "p10"]) {
    t.deps = [id];
    assert.throws(() => validate(s));
  }
  t.deps = ["p01"];
  t.status = "Complete";
  assert.throws(() => validate(s));
  p.issues[0].resolution = "Fixed";
  validate(s);
  p.tasks[0].status = "In progress";
  assert.throws(() => validate(s), /Reopen/);
  p.tasks[0].status = "Complete";
  c.tasks[0].deps = ["p25"];
  assert.throws(() => validate(s), /Circular/);
});
test("AC04,09,11 health precedence and milestone deadline", () => {
  const { p, t, d } = setup();
  p.launch = date("31");
  p.tasks.slice(2).forEach((x) => (x.due = date("28")));
  assert.equal(assess(p, d).health, "Blocked");
  p.issues[0].severity = "Low";
  assert.equal(assess(p, d).health, "Blocked");
  p.steps[1].due = date("20");
  assert.equal(assess(p, d).health, "On track");
  p.issues[0].resolution = "Received";
  assert.equal(t.status, "In progress");
  t.status = "Complete";
  assert.equal(assess(p, d).percent, 50);
  assert(finished(p.tasks.slice(0, 3)));
  assert(!finished([]));
  p.launch = date("25");
  assert.equal(assess(p, d).health, "At risk");
});
test("AC10,13 launch gates", () => {
  const { s, b, d, p } = setup();
  b.life = "Launched";
  assert.throws(() => validate(s));
  b.tasks = [];
  assert.equal(assess(b, d).percent, 0);
  assert.throws(() => validate(s));
  b.life = "Archived";
  p.tasks.forEach((t) => (t.required = t.id === "p00"));
  assert(!assess(p, d).ready);
  p.issues[0].resolution = "Closed";
  assert(assess(p, d).ready);
  p.life = "Launched";
  validate(s);
  assert(!assess(p, d).soon);
});
test("AC12 episodes", () => {
  const { s, m, d } = setup(),
    t = m.tasks[3];
  for (let i = 3; i <= 4; i++)
    s.events.unshift({
      ...follow(s, t, "Reminder"),
      date: d,
      id: "x" + i,
      task: t.id,
      project: m.id,
      time: i,
      before: "",
    });
  validate(s);
  assert.equal(s.events.filter((e) => e.follow?.escalation).length, 1);
  t.status = "Complete";
  assert.throws(() => follow(s, t, "again"));
  const copy = { ...t };
  t.status = "In progress";
  transition(copy, t);
  assert.equal(count(s, t), 0);
  validate(s);
});
test("AC03,15 restore", () => {
  const { s, t } = setup();
  assert.deepEqual(restore(JSON.stringify(s)), s);
  for (const bad of ["{", "{}", "null", JSON.stringify({ ...s, version: 2 })])
    assert.throws(() => restore(bad));
  for (const patch of [
    { owner: "8" },
    { mid: "p1m1" },
    { due: "2026-04-31" },
    { title: " " },
    { deps: ["p13"] },
  ]) {
    let a = fixture();
    Object.assign(a.projects[0].tasks[2], patch);
    assert.throws(() => validate(a));
  }
});
test("AC06 deep chain, shared prerequisites, cycle and capacity", () => {
  const { c, s } = setup();
  c.issues = [];
  c.tasks = Array.from({ length: 100 }, (_, i) => ({
    ...c.tasks[0],
    id: "node" + i,
    status: "Not started",
    deps: i > 1 ? ["node" + (i - 1), "node0"] : i ? ["node0"] : [],
  }));
  validate(s);
  c.tasks[0].deps = ["node99"];
  assert.throws(() => validate(s), /Circular/);
  c.tasks[0].deps = [];
  c.tasks.push({ ...c.tasks[0], id: "extra" });
  assert.throws(() => validate(s), /100/);
});
test("AC04–07 parallel prerequisites and multiple issues", () => {
  const { p, s, t, d } = setup();
  const other = p.tasks[3],
    result = p.tasks[4];
  other.deps = [];
  result.deps = [t.id, other.id];
  p.issues.push({ ...p.issues[0], id: "second", severity: "Low" });
  p.issues[0].resolution = "received";
  t.status = "Complete";
  assert.throws(() => validate(s));
  p.issues[1].resolution = "verified";
  validate(s);
  result.status = "Complete";
  assert.throws(() => validate(s), /Validate route/);
  other.status = "Complete";
  validate(s);
  assert(assess(p, d).ready);
  assert.equal(assess(p, d).percent, 83);
  assert.equal(queue([p], d).length, 0);
});
test("AC08 timezone-independent seven calendar days", () => {
  assert.equal(week("2011-12-23"), "2011-12-30");
  assert.equal(week("2026-03-06"), "2026-03-13");
  assert.equal(week("2026-10-30"), "2026-11-06");
  assert.equal(week("9999-12-29"), "9999-12-31");
});
test("AC08–10 launch boundaries and phase", () => {
  const { b, c, h, d, m } = setup();
  c.launch = date("26");
  assert.equal(assess(c, d).health, "On track");
  c.launch = date("25");
  assert.equal(assess(c, d).health, "At risk");
  c.launch = d;
  assert(assess(c, d).soon);
  h.launch = date("17");
  assert.equal(assess(h, d).health, "At risk");
  assert(assess(h, d).ready);
  b.launch = date("17");
  assert.equal(assess(b, d).health, "At risk");
  assert(!assess(b, d).ready);
  m.tasks[3].due = d;
  assert(!overdue(m.tasks[3], d));
  m.tasks[3].due = date("17");
  m.tasks[4].due = d;
  assert.equal(assess(m, d).health, "Blocked");
  m.tasks[4].due = date("19");
  assert.equal(assess(m, d).health, "At risk");
  assert.equal(assess(m, d).phase, "Validation");
});
test("AC09–11 next action prioritizes outstanding launch gate", () => {
  const { b, p, d } = setup();
  b.tasks[0].status = "Complete";
  b.tasks[0].required = true;
  b.issues = [
    { ...p.issues[0], task: b.tasks[4].id, next: "Obtain clearance" },
  ];
  assert.equal(assess(b, d).phase, "Launch review");
  assert.equal(assess(b, d).next, "Obtain clearance");
  b.issues[0].severity = "Low";
  assert(assess(b, d).ready);
});
test("AC12,15 restore cannot lose follow-up metadata", () => {
  const { s } = setup();
  delete s.events[0].follow;
  assert.throws(() => restore(JSON.stringify(s)));
});
test("AC15 corrupt snapshots and limits", () => {
  for (const mutate of [
    (s: ReturnType<typeof fixture>) => (s.events[0].follow!.escalation = true),
    (s: ReturnType<typeof fixture>) => (s.events[0].follow!.sequence = 99),
    (s: ReturnType<typeof fixture>) => (s.projects[0].issues[0].task = "p13"),
    (s: ReturnType<typeof fixture>) => (s.projects[0].id = "p1"),
    (s: ReturnType<typeof fixture>) =>
      (s.projects = Array(51).fill(s.projects[0])),
  ]) {
    const s = fixture();
    mutate(s);
    assert.throws(() => restore(JSON.stringify(s)));
  }
});
