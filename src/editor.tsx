import { useRef, useState, useEffect, type FormEvent } from "react";
import { X } from "lucide-react";
import {
  people,
  levels,
  states,
  type Store,
  type Project,
  type Issue,
  type Task,
  type EventRow,
} from "./model";
import { type Edit } from "./detail";
import { fixture } from "./fixture";
import { count, transition, follow, done, task, reasons } from "./domain";
import { owner } from "./ui";
const uid = () => crypto.randomUUID();
export function Editor({
  s,
  p,
  e,
  close,
  commit,
  record,
}: {
  record: (s: Store) => void;
  s: Store;
  p?: Project;
  e: Edit;
  close: () => void;
  commit: (s: Store) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    [error, E] = useState("");
  useEffect(() => {
    const el = ref.current!,
      old = document.activeElement as HTMLElement;
    el.showModal();
    (el.querySelector("input,textarea,select") as HTMLElement)?.focus();
    return () => {
      el.close();
      if (old?.isConnected && old !== document.body) old.focus();
      else
        (
          document.querySelector<HTMLElement>('.tabs [aria-pressed="true"]') ??
          document.querySelector<HTMLElement>("main h1")
        )?.focus();
    };
  }, []);
  const { kind: k, t, b } = e;
  const available = p?.tasks.filter((x) => !done(x)) ?? [];
  function taskLabel(x: Task) {
    const ts = p!.tasks;
    return ts.some((other) => other.id !== x.id && other.title === x.title)
      ? x.title + " (task " + (ts.indexOf(x) + 1) + ")"
      : x.title;
  }
  const title = {
    reset: "Reset demo",
    date: "Scenario date",
    follow: "Log follow-up",
    resolve: "Resolve blocker",
    Active: "Reopen project",
    Launched: "Mark launched",
    Archived: "Archive project",
    task: t ? "Edit task" : "Add task",
    project: p ? "Edit project" : "New project",
    blocker: b ? "Edit blocker" : "Add blocker",
  }[k];
  const input = (
    label: string,
    name: string,
    value = "",
    type = "text",
    required = true,
  ) => (
    <label>
      {label}
      <input
        type={type}
        name={name}
        defaultValue={value}
        required={required}
        maxLength={160}
        min={type === "date" ? "1000-01-01" : undefined}
        max={type === "date" ? "9999-12-31" : undefined}
      />
    </label>
  );
  const select = (
    label: string,
    name: string,
    value: string | undefined,
    opts: readonly string[],
    ids?: string[],
  ) => (
    <label>
      {label}
      <select aria-label={label} name={name} defaultValue={value} required>
        {opts.map((x, i) => (
          <option key={i} value={ids?.[i] ?? x}>
            {x}
          </option>
        ))}
      </select>
    </label>
  );
  const person = select(
    "Owner",
    "owner",
    b?.owner ?? t?.owner ?? p?.owner,
    people.map((x) => x.join(" · ")),
    people.map((_, i) => String(i)),
  );
  const steps =
    p?.steps ??
    ["Discovery", "Configuration", "Validation", "Go-live"].map((name) => ({
      name,
      due: s.date,
      id: "",
    }));
  function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget),
      v = (name: string) => String(f.get(name) ?? "").trim();
    try {
      if (k === "reset") return commit(fixture());
      const next = structuredClone(s);
      if (k === "date") {
        next.date = v("date");
        return commit(next);
      }
      let project = next.projects.find((x) => x.id === p?.id)!;
      let event: EventRow = {
        id: uid(),
        date: s.date,
        time: Date.now(),
        action: title,
        before: "",
        after: "",
        project: p?.id || "",
        task: t?.id || "",
      };
      function diff(
        old: Record<string, string> | undefined,
        now: Record<string, string>,
      ) {
        const keys = Object.keys(now).filter((key) => old?.[key] !== now[key]);
        if (!keys.length) throw Error("Change a field before saving.");
        const show = (r: Record<string, string>) =>
          keys.map((key) => key + " · " + (r[key] || "None")).join(" / ");
        event.before = old ? show(old) : "";
        event.after = show(now);
      }
      for (const name of ["client", "name", "title", "next"]) {
        if (f.has(name) && !v(name))
          throw Error(
            "Enter a " +
              {
                client: "client name",
                name: "project name",
                title: "title",
                next: "next action",
              }[name] +
              " before saving.",
          );
      }
      if (k === "project") {
        const x: Project = {
          ...(project || {
            id: uid(),
            life: "Active",
            created: s.date,
            tasks: [],
            issues: [],
          }),
          name: v("name"),
          client: v("client"),
          description: v("description"),
          launch: v("launch"),
          owner: v("owner"),
          steps: steps.map((m, i) => ({
            ...m,
            id: m.id || uid(),
            due: v("step" + i),
          })),
        };
        const show = (a: Project) => ({
          Client: a.client,
          Project: a.name,
          Description: a.description,
          Launch: a.launch,
          Owner: owner(a.owner),
          ...Object.fromEntries(a.steps.map((m) => [m.name, m.due])),
        });
        diff(p && show(p), show(x));
        event.project = x.id;
        if (p) Object.assign(project, x);
        else next.projects.push(x);
      } else if (k === "task") {
        const x: Task = {
          id: t?.id || uid(),
          title: v("title"),
          status: v("status") as Task["status"],
          owner: v("owner"),
          mid: v("mid"),
          due: v("due"),
          required: f.has("required"),
          deps: f.getAll("deps").map(String),
          episode: t?.episode || 0,
        };
        if (t && done(t) && !done(x)) {
          const downstream = project.tasks.filter(
            (other) => done(other) && other.deps.includes(t.id),
          );
          if (downstream.length) {
            const msg =
              "Reopen completed dependents first · " +
              downstream.map((y) => y.title).join(", ");
            next.events.unshift({
              ...event,
              action: "Reopen rejected",
              before: t.status,
              after: "Unchanged · " + msg,
            });
            record(next);
            E(msg);
            ref.current?.scrollTo(0, 0);
            return;
          }
        }
        if (t) transition(t, x);
        const show = (a: Task) => ({
          Task: a.title,
          Status: a.status,
          Owner: owner(a.owner),
          Milestone: steps.find((m) => m.id === a.mid)!.name,
          Due: a.due,
          Required: String(a.required),
          Prerequisites: a.deps.map((id) => taskLabel(task(p!, id))).join(", "),
        });
        diff(t && show(t), show(x));
        event.task = x.id;
        if (t) Object.assign(task(project, t.id), x);
        else project.tasks.push(x);
      } else if (k === "blocker") {
        const x: Issue = {
          id: b?.id || uid(),
          task: v("task"),
          title: v("title"),
          owner: v("owner"),
          severity: v("severity") as Issue["severity"],
          next: v("next"),
          opened: b?.opened || s.date,
          resolution: "",
        };
        const show = (a: Issue) => ({
          Issue: a.title,
          Task: taskLabel(task(p!, a.task)),
          Owner: owner(a.owner),
          Severity: a.severity,
          Next: a.next,
        });
        diff(b && show(b), show(x));
        event.task = x.task;
        if (b)
          Object.assign(
            project.issues.find((i) => i.id === b.id)!,
            x,
          );
        else project.issues.push(x);
      } else if (k === "resolve") {
        if (!v("note")) throw Error("Enter a resolution reason");
        project.issues.find((i) => i.id === b!.id)!.resolution = v("note");
        event.task = b!.task;
        event.before = b!.title + " · Open";
        event.after = "Resolved · " + v("note");
      } else if (k === "follow") Object.assign(event, follow(s, t!, v("note")));
      else {
        event.before = project.life;
        event.after = project.life = k;
      }
      next.events.unshift(event);
      commit(next);
    } catch (err) {
      E(err instanceof Error ? err.message : "Unable to save");
      ref.current?.scrollTo(0, 0);
    }
  }
  return (
    <dialog ref={ref} aria-labelledby="title" onCancel={close}>
      <form onSubmit={submit}>
        <div className="between">
          <h2 id="title">{title}</h2>
          <button
            className="plain"
            type="button"
            onClick={close}
            aria-label="Close"
          >
            <X />
          </button>
        </div>
        {error && (
          <p role="alert" className="danger">
            {error}
          </p>
        )}
        {k === "reset" ? (
          <p>
            Replace all local projects and history with the original fictional
            demo? This cannot be undone.
          </p>
        ) : k === "date" ? (
          <>
            {input("Scenario date (New York)", "date", s.date, "date")}
            <small>
              Recalculates deadlines without changing saved task dates.
            </small>
          </>
        ) : k === "project" ? (
          <>
            {input("Client", "client", p?.client)}
            {input("Project name", "name", p?.name)}
            {input(
              "Description (optional)",
              "description",
              p?.description,
              "text",
              false,
            )}
            {person}
            {input("Launch date", "launch", p?.launch ?? s.date, "date")}
            <fieldset>
              <legend>Milestone dates</legend>
              {steps.map((m, i) => (
                <div key={i}>{input(m.name, "step" + i, m.due, "date")}</div>
              ))}
            </fieldset>
          </>
        ) : k === "task" ? (
          <>
            {input("Task title", "title", t?.title)}
            {person}
            {input("Due date", "due", t?.due ?? s.date, "date")}
            {select(
              "Milestone",
              "mid",
              t?.mid,
              steps.map((m) => m.name),
              steps.map((m) => m.id),
            )}
            {select("Status", "status", t?.status, states)}
            {t && reasons(p!, t).length > 0 && (
              <small>
                Cannot complete until cleared · {reasons(p!, t).join(", ")}
              </small>
            )}
            <label>
              <input
                type="checkbox"
                name="required"
                defaultChecked={t?.required ?? true}
              />
              Required for launch
            </label>
            <fieldset>
              <legend>Prerequisites</legend>
              {p!.tasks
                .filter((x) => x.id !== t?.id)
                .map((x) => (
                  <label key={x.id}>
                    <input
                      type="checkbox"
                      name="deps"
                      value={x.id}
                      defaultChecked={t?.deps.includes(x.id)}
                    />
                    {taskLabel(x)}
                  </label>
                ))}
              {p!.tasks.length <= Number(!!t) && "No other tasks yet"}
            </fieldset>
          </>
        ) : k === "blocker" ? (
          <>
            {input("Issue", "title", b?.title)}
            {select(
              "Affected task",
              "task",
              b?.task || t?.id,
              available.map(taskLabel),
              available.map((x) => x.id),
            )}
            {select("Severity", "severity", b?.severity || "Medium", levels)}
            {person}
            {input("Next action", "next", b?.next)}
          </>
        ) : k === "follow" || k === "resolve" ? (
          <>
            <p>{t?.title || b?.title}</p>
            {k === "follow" && (
              <small>
                Simulation only. Nothing is sent.{" "}
                {count(s, t!) === 2
                  ? "This third follow-up logs a manager escalation."
                  : "One escalation per episode on follow-up three."}
              </small>
            )}
            {input(
              k === "follow" ? "Follow-up note" : "Resolution reason",
              "note",
            )}
          </>
        ) : (
          <p>
            Change {p?.client} from {p?.life} to {k}? History will be preserved.
          </p>
        )}
        <div className="row end">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary">
            {["reset", "Active", "Archived", "Launched"].includes(k)
              ? "Confirm"
              : k === "follow"
                ? "Log simulation"
                : "Save changes"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
