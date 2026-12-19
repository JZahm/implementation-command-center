import { useState } from "react";
import { Plus, ChevronRight, Link2, Pencil, CalendarDays } from "lucide-react";
import { type Project, type Store, type Task, type Issue } from "./model";
import {
  assess,
  done,
  finished,
  task,
  overdue,
  reasons,
  count,
} from "./domain";
import { fmt, Person, owner, Badge, Log, Section } from "./ui";
export type Edit = {
  kind:
    | "project"
    | "task"
    | "blocker"
    | "resolve"
    | "follow"
    | "reset"
    | "Launched"
    | "Archived"
    | "Active"
    | "date";
  t?: Task;
  b?: Issue;
  fresh?: boolean;
};
export function Detail({
  p,
  s,
  edit,
  focus,
}: {
  p: Project;
  s: Store;
  edit: (x: Edit) => void;
  focus?: string;
}) {
  const [tab, T] = useState("Work plan"),
    [selected, F] = useState(focus);
  const a = assess(p, s.date),
    active = p.life === "Active";
  function jump(id: string) {
    T("Work plan");
    F(id);
    requestAnimationFrame(() => document.getElementById("task" + id)?.focus());
  }
  function link(id: string) {
    let t = task(p, id);
    return (
      <button key={id} className="link" onClick={() => jump(id)}>
        <Link2 />
        {t.title} · {t.status}
      </button>
    );
  }
  return (
    <>
      <div className="summary">
        <div>
          <Badge v={a.health} />
          <p>{a.reason}</p>
          <small>{p.description}</small>
        </div>
        <div>
          <small>Project owner</small>
          <Person id={p.owner} />
          <p>
            {a.phase} · {a.percent}% complete
          </p>
        </div>
        <div>
          <small>Target launch · {fmt(p.launch, true)}</small>
          <b>
            {!a.required.length
              ? "Not assessed"
              : a.ready
                ? "Ready for launch"
                : "Not ready"}
          </b>
          <p>
            {a.left.length} required remaining · {a.high.length} open high
            blockers
          </p>
        </div>
        <div className="row wrap">
          {active ? (
            <>
              <button
                disabled={!a.ready}
                onClick={() => edit({ kind: "Launched" })}
              >
                Mark launched
              </button>
              <button onClick={() => edit({ kind: "Archived" })}>
                Archive
              </button>
            </>
          ) : (
            <button onClick={() => edit({ kind: "Active" })}>
              Reopen project
            </button>
          )}
        </div>
      </div>
      <div className="tabs">
        {["Work plan", "Blockers", "Timeline", "Activity"].map((v) => (
          <button aria-pressed={tab === v} key={v} onClick={() => T(v)}>
            {v}
            {v === "Blockers"
              ? " (" + p.issues.filter((x) => !x.resolution).length + ")"
              : ""}
          </button>
        ))}
      </div>
      {tab === "Activity" ? (
        <Log s={s} p={p} />
      ) : tab === "Timeline" ? (
        <Section title="Planned dates">
          {[
            ...p.steps.map((m) => ({
              date: m.due,
              title: "Milestone · " + m.name,
              id: "",
            })),
            ...p.tasks.map((t) => ({ date: t.due, title: t.title, id: t.id })),
            { date: p.launch, title: "Target launch", id: "" },
          ]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((x, i) => (
              <article className="row" key={i}>
                <CalendarDays />
                {fmt(x.date, true)} {x.id ? link(x.id) : <b>{x.title}</b>}
              </article>
            ))}
        </Section>
      ) : tab === "Blockers" ? (
        <Section
          title="Blocker register"
          action={
            active && (
              <button
                disabled={!p.tasks.some((x) => !done(x))}
                onClick={() => edit({ kind: "blocker" })}
              >
                Add blocker
              </button>
            )
          }
        >
          {!p.issues.length && (
            <article>
              No issues recorded. Add a blocker to an unfinished task to track a
              delay.
            </article>
          )}
          {p.issues.map((b) => (
            <article key={b.id}>
              <div className="row wrap">
                <h3>{b.title}</h3>
                <Badge v={b.severity} />
                <Badge v={b.resolution ? "Resolved" : "Open"} />
              </div>
              <p>
                {owner(b.owner)} · Opened {fmt(b.opened, true)} · {link(b.task)}
              </p>
              Next action · {b.next}
              {b.resolution ? (
                <p>Resolution · {b.resolution}</p>
              ) : (
                active && (
                  <div className="row space">
                    <button onClick={() => edit({ kind: "blocker", b })}>
                      Edit blocker
                    </button>
                    <button onClick={() => edit({ kind: "resolve", b })}>
                      Resolve
                    </button>
                  </div>
                )
              )}
            </article>
          ))}
        </Section>
      ) : (
        <Section
          title="Milestones & tasks"
          action={
            active && (
              <button onClick={() => edit({ kind: "task" })}>
                <Plus />
                Add task
              </button>
            )
          }
        >
          {p.steps.map((m) => {
            const ts = p.tasks.filter((t) => t.mid === m.id);
            return (
              <div key={m.id}>
                <div className="band row wrap">
                  <b>{m.name}</b>
                  {fmt(m.due, true)} · {ts.filter(done).length}/{ts.length}{" "}
                  complete ·{" "}
                  {ts.some((t) => t.required) ? "Required" : "Optional"}
                  <Badge
                    v={
                      finished(ts)
                        ? "Complete"
                        : ts.some((t) => t.status !== "Not started")
                          ? "In progress"
                          : "Not started"
                    }
                  />
                </div>
                {ts.map((t) => {
                  let why = reasons(p, t),
                    open = selected === t.id;
                  return (
                    <article key={t.id} className={open ? "selected" : ""}>
                      <button
                        aria-expanded={open}
                        id={"task" + t.id}
                        className="plain wide"
                        onClick={() => F(open ? undefined : t.id)}
                      >
                        <ChevronRight
                          style={{ transform: open ? "rotate(90deg)" : "" }}
                        />
                        <span className="grow">
                          {t.title}
                          <small>
                            {owner(t.owner)} · Due {fmt(t.due, true)} ·{" "}
                            {t.required ? "Required" : "Optional"} ·{" "}
                            {count(s, t)} follow-ups
                          </small>
                        </span>
                        {overdue(t, s.date) && <Badge v="Overdue" />}
                        {why.length > 0 && <Badge v="Blocked" />}
                        <Badge v={t.status} />
                      </button>
                      {open && (
                        <div className="space">
                          {why.length > 0 && (
                            <p className="danger">
                              Completion blocked by {why.join(", ")}
                            </p>
                          )}
                          <div>
                            Prerequisites ·{" "}
                            {t.deps.length ? t.deps.map(link) : "None"}
                          </div>
                          <p>
                            Unlocks ·{" "}
                            {p.tasks.some((x) => x.deps.includes(t.id))
                              ? p.tasks
                                  .filter((x) => x.deps.includes(t.id))
                                  .map((x) => link(x.id))
                              : "None"}
                          </p>
                          {active && (
                            <div className="row wrap">
                              <button onClick={() => edit({ kind: "task", t })}>
                                <Pencil />
                                Edit task
                              </button>
                              {!done(t) && (
                                <>
                                  <button
                                    onClick={() => edit({ kind: "blocker", t })}
                                  >
                                    Add blocker
                                  </button>
                                  <button
                                    onClick={() => edit({ kind: "follow", t })}
                                  >
                                    Log follow-up ({count(s, t)})
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => {
                                  T("Blockers");
                                  requestAnimationFrame(() =>
                                    document
                                      .querySelector<HTMLElement>(
                                        '.tabs [aria-pressed="true"]',
                                      )
                                      ?.focus(),
                                  );
                                }}
                              >
                                View blockers
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            );
          })}
        </Section>
      )}
    </>
  );
}
