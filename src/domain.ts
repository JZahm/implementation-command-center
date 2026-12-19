import {
  people,
  states,
  lives,
  levels,
  type Project,
  type Task,
  type Store,
  type EventRow,
} from "./model";
// Business dates are Gregorian calendar labels. Never use the device clock
// or its time zone to roll a date across a month boundary.
function monthLength(y: number, m: number) {
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}
export function validDate(d: string) {
  if (typeof d !== "string" || !/^\d{4}-\d\d-\d\d$/.test(d) || d < "1000-01-01")
    return false;
  const [y, m, n] = d.split("-").map(Number);
  return n > 0 && n <= monthLength(y, m) && m >= 1 && m <= 12;
}
export function week(d: string) {
  let [y, m, n] = d.split("-").map(Number);
  n += 7;
  if (n > monthLength(y, m)) {
    n -= monthLength(y, m);
    if (++m > 12) {
      y++;
      m = 1;
    }
  }
  return y > 9999
    ? "9999-12-31"
    : [y, m, n].map((v) => String(v).padStart(2, "0")).join("-");
}
export const done = (t: Task) => t.status === "Complete";
export const overdue = (t: Task, d: string) => !done(t) && t.due < d;
export const task = (p: Project, id: string) =>
  p.tasks.find((t) => t.id === id)!;
export const unmet = (p: Project, t: Task) =>
  t.deps.map((id) => task(p, id)).filter((x) => !done(x));
export const blocking = (p: Project, t: Task) =>
  p.issues.filter((b) => b.task === t.id && !b.resolution);
export const reasons = (p: Project, t: Task) =>
  [...unmet(p, t), ...blocking(p, t)].map((x) => x.title);
export const finished = (ts: Task[]) => !!ts.length && ts.every(done);
export function assess(p: Project, d: string) {
  const ts = p.tasks,
    required = ts.filter((t) => t.required),
    left = required.filter((t) => !done(t)),
    high = p.issues.filter((b) => !b.resolution && b.severity === "High"),
    ready = finished(required) && !high.length;
  const step = (t: Task) => p.steps.find((m) => m.id === t.mid)!;
  const phase = !required.length
    ? "Not assessed"
    : (p.steps.find((m) => left.some((t) => t.mid === m.id))?.name ??
      (ready ? "Ready for launch" : "Launch review"));
  const soon = p.life === "Active" && p.launch >= d && p.launch <= week(d);
  const urgent = left.find(
    (t) =>
      high.some((b) => b.task === t.id) ||
      ((t.due <= d || step(t).due <= d) && reasons(p, t).length),
  );
  const late = left.find((t) => overdue(t, d));
  const [health, reason] =
    p.life !== "Active"
      ? [p.life, "Closed project"]
      : urgent
        ? [
            "Blocked",
            urgent.title +
              " — " +
              (high.some((b) => b.task === urgent.id)
                ? "high severity issue"
                : "task or milestone due") +
              " · Waiting on " +
              reasons(p, urgent).join(", "),
          ]
        : late
          ? ["At risk", late.title + " is overdue"]
          : p.launch < d
            ? ["At risk", "Launch date passed"]
            : soon && left.length
              ? ["At risk", "Required work remains within seven days of launch"]
              : !required.length
                ? ["Not assessed", "No required tasks"]
                : ["On track", "No urgent required work or missed launch"];
  const open = ts
    .filter((t) => !done(t))
    .sort((a, b) => a.due.localeCompare(b.due));
  const gate =
    high.find((b) => left.some((t) => t.id === b.task)) ??
    (!left.length ? high[0] : undefined);
  let target = gate
    ? task(p, gate.task)
    : urgent || late || open.find((t) => t.required) || open[0];
  const seen = new Set<string>();
  while (!gate && target && !seen.has(target.id) && unmet(p, target).length) {
    seen.add(target.id);
    target = unmet(p, target)[0];
  }
  return {
    health,
    reason,
    phase,
    ready,
    soon,
    left,
    required,
    high,
    open,
    percent: Math.round((100 * (ts.length - open.length)) / (ts.length || 1)),
    next: ready
      ? "Confirm launch"
      : target
        ? gate?.next || blocking(p, target)[0]?.next || target.title
        : "Add required tasks",
    target,
  };
}
export function queue(ps: Project[], d: string) {
  return ps
    .filter((p) => p.life === "Active")
    .flatMap((p) => {
      const a = assess(p, d);
      return [
        ...p.issues
          .filter((b) => !b.resolution)
          .map((b) => ({
            p,
            t: task(p, b.task),
            rank: b.severity === "High" ? 0 : 2,
            label: b.severity + " blocker",
            title: b.title,
            date: b.opened,
          })),
        ...a.open
          .filter((t) => overdue(t, d))
          .map((t) => ({
            p,
            t,
            rank: 1,
            label: "Overdue",
            title: t.title,
            date: t.due,
          })),
        ...((a.soon || p.launch < d) && a.left.length
          ? [
              {
                p,
                t: a.target,
                rank: 3,
                label: "Launch pending",
                title: a.left.length + " required remaining",
                date: p.launch,
              },
            ]
          : []),
      ];
    })
    .sort((a, b) => a.rank - b.rank || a.date.localeCompare(b.date));
}
function check(ok: unknown, msg = "Invalid record or missing field") {
  if (!ok) throw Error(msg);
}
const filled = (v: string) => typeof v === "string" && !!v.trim();
export function validate(s: Store) {
  check(
    s.version === 1 &&
      validDate(s.date) &&
      Array.isArray(s.projects) &&
      Array.isArray(s.events),
    "Unsupported schema or date",
  );
  check(s.projects.length <= 50, "Maximum 50 projects");
  const ids = new Set<string>();
  function unique(id: string) {
    check(filled(id) && !ids.has(id), "Duplicate or missing ID");
    ids.add(id);
  }
  const owner = (v: string) => people.some((_, i) => String(i) === v);
  for (const p of s.projects) {
    unique(p.id);
    check(
      filled(p.client) &&
        filled(p.name) &&
        typeof p.description === "string" &&
        owner(p.owner) &&
        validDate(p.created) &&
        validDate(p.launch) &&
        lives.includes(p.life) &&
        Array.isArray(p.steps) &&
        p.steps.length &&
        Array.isArray(p.tasks) &&
        Array.isArray(p.issues),
    );
    check(p.tasks.length <= 100, "Maximum 100 tasks per project");
    for (const m of p.steps) {
      unique(m.id);
      check(filled(m.name) && validDate(m.due));
    }
    for (const t of p.tasks) {
      unique(t.id);
      check(
        filled(t.title) &&
          owner(t.owner) &&
          typeof t.required === "boolean" &&
          states.includes(t.status) &&
          validDate(t.due) &&
          Number.isSafeInteger(t.episode) &&
          t.episode >= 0 &&
          p.steps.some((m) => m.id === t.mid) &&
          Array.isArray(t.deps) &&
          new Set(t.deps).size === t.deps.length,
      );
    }
    for (const b of p.issues) {
      unique(b.id);
      check(
        task(p, b.task) &&
          owner(b.owner) &&
          filled(b.title) &&
          filled(b.next) &&
          levels.includes(b.severity) &&
          validDate(b.opened) &&
          (b.resolution === "" || filled(b.resolution)),
      );
    }
    const seen = new Set<string>(),
      path = new Set<string>();
    function visit(t: Task) {
      check(t, "Prerequisites must belong to this project");
      check(!path.has(t.id), "Circular dependency — remove the link");
      if (seen.has(t.id)) return;
      path.add(t.id);
      for (const id of t.deps) {
        check(id !== t.id, "Tasks cannot depend on themselves");
        visit(task(p, id));
      }
      path.delete(t.id);
      seen.add(t.id);
    }
    p.tasks.forEach(visit);
    for (const t of p.tasks)
      if (done(t) && reasons(p, t).length)
        throw Error(
          "Cannot keep “" +
            t.title +
            "” complete. Reopen it or clear these prerequisites and blockers first · " +
            reasons(p, t).join(", "),
        );
    check(
      p.life !== "Launched" || assess(p, s.date).ready,
      "Launch requires completed required work and no open high blockers",
    );
  }
  const counts = new Map<string, number>();
  for (const e of [...s.events].reverse()) {
    unique(e.id);
    const p = s.projects.find((x) => x.id === e.project),
      t = p && task(p, e.task);
    check(
      p &&
        (e.task === "" || t) &&
        filled(e.action) &&
        validDate(e.date) &&
        Number.isFinite(e.time) &&
        typeof e.before === "string" &&
        typeof e.after === "string",
    );
    check(
      e.action.startsWith("Simulated follow-up #") === (e.follow !== undefined),
      "Incomplete follow-up event",
    );
    if (e.follow !== undefined) {
      const f = e.follow,
        key = JSON.stringify([e.task, f.episode]),
        n = (counts.get(key) || 0) + 1;
      check(
        t &&
          Number.isInteger(f.episode) &&
          f.episode >= 0 &&
          f.episode <= t.episode &&
          f.sequence === n &&
          e.action === followLabel(n) &&
          f.escalation === (n === 3) &&
          filled(e.after),
      );
      counts.set(key, n);
    }
  }
  return s;
}
export const count = (s: Store, t: Task) =>
  s.events.filter((e) => e.task === t.id && e.follow?.episode === t.episode)
    .length;
function followLabel(sequence: number) {
  return (
    "Simulated follow-up #" +
    sequence +
    (sequence === 3 ? " · Manager escalation (simulated)" : "")
  );
}
export function follow(
  s: Store,
  t: Task,
  note: string,
): Pick<EventRow, "action" | "follow" | "after"> {
  check(!done(t) && filled(note), "Choose unfinished work and add a note");
  let sequence = count(s, t) + 1;
  return {
    action: followLabel(sequence),
    after: note,
    follow: { sequence, episode: t.episode, escalation: sequence === 3 },
  };
}
export function transition(old: Task, t: Task) {
  if (done(old) && !done(t)) t.episode = old.episode + 1;
}
