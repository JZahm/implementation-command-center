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
