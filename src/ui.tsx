import { useState, type ReactNode } from "react";
import {
  CircleCheck,
  TriangleAlert,
  CircleDashed,
  Ban,
  Search,
  ArrowUpDown,
  ChevronRight,
  ArrowUpRight,
  Clock3,
  Flag,
  Layers,
  Truck,
  Wheat,
  GraduationCap,
  Orbit,
  Factory,
  Building2,
  BriefcaseBusiness,
  Rocket,
} from "lucide-react";
import { people, type Store, type Project, type Task } from "./model";
import { assess, queue, overdue, task } from "./domain";
const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
export function fmt(d: string, year = false) {
  const [y, m, day] = d.split("-").map(Number);
  return months[m - 1] + " " + day + (year ? ", " + y : "");
}
export const owner = (id: string) => people[Number(id)][0];
export function Person({ id }: { id: string }) {
  return (
    <span className="row">
      <span className={"avatar a" + id}>
        {owner(id)
          .split(" ")
          .map((w) => w[0])
          .join("")}
      </span>
      {owner(id)}
    </span>
  );
}
export function Mark({ p }: { p: Project }) {
  const i = Number(p.id[1]),
    Icon =
      [Truck, Layers, Wheat, GraduationCap, Orbit, Factory][i] || Building2;
  return (
    <span className={"mark a" + i}>
      <Icon />
    </span>
  );
}
export function Badge({ v }: { v: string }) {
  let i = [
      "On track",
      "At risk",
      "Blocked",
      "Ready for launch",
      "Complete",
      "Launched",
      "Resolved",
      "Overdue",
      "High",
    ].indexOf(v),
    kind = [0, 3, 4, 5, 6].includes(i)
      ? "green"
      : i === 1
        ? "amber"
        : [2, 7, 8].includes(i)
          ? "red"
          : "gray",
    Icon =
      kind === "green"
        ? CircleCheck
        : kind === "amber"
          ? TriangleAlert
          : kind === "red"
            ? Ban
            : CircleDashed;
  return (
    <span className={"badge " + kind}>
      <Icon />
      {v}
    </span>
  );
}
export function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section>
      <div className="between pad">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Log({ s, p }: { s: Store; p?: Project }) {
  let events = s.events.filter((e) => !p || e.project === p.id);
  return (
    <Section
      title="Activity log"
      action={<small>Scenario dates · Newest first</small>}
    >
      {events.map((e) => {
        let project = s.projects.find((x) => x.id === e.project)!;
        return (
          <article key={e.id}>
            <small>
              {fmt(e.date, true)} · {project.client}{" "}
              {e.task && " / " + task(project, e.task).title}
            </small>
            <h3>{e.action}</h3>
            <div className="muted">
              {e.before && <>{e.before} → </>}
              {e.after}
            </div>
          </article>
        );
      })}
      {!events.length && (
        <article>Changes will appear here after your first edit.</article>
      )}
    </Section>
  );
}
export type Go = (p: Project, t?: Task) => void;
export function Portfolio({
  s,
  closed,
  go,
}: {
  s: Store;
  closed: boolean;
  go: Go;
}) {
  const [q, Q] = useState(""),
    [health, H] = useState(""),
    [phase, P] = useState(""),
    [who, W] = useState(""),
    [sort, S] = useState("");
  const ps = s.projects.filter((p) => (p.life === "Active") !== closed),
    d = s.date,
    all = ps.map((p) => ({ p, ...assess(p, d) })),
    items = queue(ps, d);
  const visible = all
    .filter(
      (a) =>
        (!who || owner(a.p.owner) === who) &&
        (!health || a.health === health) &&
        (!phase || a.phase === phase) &&
        (a.p.client + " " + a.p.name)
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort
        ? b.open.length - a.open.length
        : a.p.launch.localeCompare(b.p.launch),
    );
  function filter(
    label: string,
    v: string,
    set: (x: string) => void,
    options: string[],
  ) {
    return (
      <select
        aria-label={label}
        value={v}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">{label}</option>
        {[...new Set(options)].map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    );
  }
  return (
    <>
      {!closed && (
        <div className="stats">
          {[
            "Active projects",
            "At risk",
            "Blocked",
            "Overdue tasks",
            "Launches · 7 days",
          ].map((label, i) => {
            let Icon = [BriefcaseBusiness, TriangleAlert, Ban, Clock3, Rocket][
              i
            ];
            return (
              <div className="stat" key={label}>
                <span
                  className={
                    "tile " + ["violet", "amber", "red", "orange", "blue"][i]
                  }
                >
                  <Icon />
                </span>
                <div>
                  {label}
                  <strong>
                    {
                      [
                        ps.length,
                        all.filter((a) => a.health === "At risk").length,
                        all.filter((a) => a.health === "Blocked").length,
                        all.flatMap((a) => a.open).filter((t) => overdue(t, d))
                          .length,
                        all.filter((a) => a.soon).length,
                      ][i]
                    }
                  </strong>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className={closed ? "" : "grid"}>
        <Section
          title={closed ? "Closed projects" : "Implementations"}
          action={
            <span className="muted">
              {visible.length} of {ps.length} projects
            </span>
          }
        >
          <div className="filters">
            <label className="search">
              <Search />
              <input
                aria-label="Search projects"
                placeholder="Search projects…"
                value={q}
                onChange={(e) => Q(e.target.value)}
              />
            </label>
            {filter(
              closed ? "Lifecycle" : "Health",
              health,
              H,
              closed
                ? ["Archived", "Launched"]
                : ["On track", "At risk", "Blocked", "Not assessed"],
            )}
            {filter("Phase", phase, P, [
              ...all.map((x) => x.phase),
              ...(phase ? [phase] : []),
            ])}
            {filter(
              "Owner",
              who,
              W,
              people.map((x) => x[0]),
            )}
            <label className="sort">
              <ArrowUpDown />
              <select
                aria-label="Sort projects"
                value={sort}
                onChange={(e) => S(e.target.value)}
              >
                <option value="">Launch date</option>
                <option>Most unresolved</option>
              </select>
            </label>
          </div>
          <table>
            <thead>
              <tr>
                {[
                  "Client / Project",
                  "Phase / Next action",
                  "Owner",
                  "Launch",
                  "Progress",
                  closed ? "Lifecycle" : "Health",
                  "",
                ].map((x) => (
                  <th key={x}>{x || <span className="sr">Open</span>}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map(({ p, phase, next, percent, health, reason }) => (
                <tr key={p.id} onClick={() => go(p)}>
                  <td>
                    <button className="plain client">
                      <Mark p={p} />
                      <span>
                        {p.client}
                        <small>{p.name}</small>
                      </span>
                    </button>
                  </td>
                  <td>
                    {phase}
                    {!closed && <small>{next}</small>}
                  </td>
                  <td>
                    <span title={owner(p.owner)}>
                      <Person id={p.owner} />
                    </span>
                  </td>
                  <td>{fmt(p.launch, !p.launch.startsWith(d.slice(0, 4)))}</td>
                  <td>
                    <div className="progress">
                      {percent}%
                      <progress
                        aria-label={p.client + " completion"}
                        value={percent}
                        max="100"
                      />
                    </div>
                  </td>
                  <td title={reason}>
                    <Badge v={health} />
                  </td>
                  <td>
                    <ChevronRight />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visible.length && (
            <article>
              No matching projects.{" "}
              <button
                onClick={() => {
                  Q("");
                  H("");
                  P("");
                  W("");
                }}
              >
                Clear filters
              </button>
            </article>
          )}
        </Section>
        {!closed && (
          <Section
            title="Attention queue"
            action={<b className="pill">{items.length}</b>}
          >
            {items.map(({ p, t, label, title, date, rank }, i) => {
              let Icon = [Ban, Clock3, Flag, Rocket][rank];
              return (
                <button key={i} className="item plain" onClick={() => go(p, t)}>
                  <span
                    className={
                      "tile " + ["red", "orange", "amber", "violet"][rank]
                    }
                  >
                    <Icon />
                  </span>
                  <span>
                    <b className={["danger", "rust", "rust", "purple"][rank]}>
                      {label} · {fmt(date)}
                    </b>
                    <strong>{title}</strong>
                    <small>{p.client}</small>
                  </span>
                  <ArrowUpRight />
                </button>
              );
            })}
            {!items.length && (
              <article>
                All clear. No overdue work, blockers or pending launch gates.
              </article>
            )}
          </Section>
        )}
      </div>
    </>
  );
}
