import { createRoot } from "react-dom/client";
import { useState, useRef } from "react";
import {
  LayoutDashboard,
  Archive,
  History,
  RotateCcw,
  CalendarDays,
  Plus,
  ArrowLeft,
  Pencil,
  Database,
} from "lucide-react";
import { load, save } from "./storage";
import { fixture } from "./fixture";
import { Portfolio, Log, fmt, Mark } from "./ui";
import { Detail, type Edit } from "./detail";
import { Editor } from "./editor";
import type { Store } from "./model";
import "./style.css";
function App() {
  const [data, D] = useState(load),
    [page, N] = useState(0),
    [id, I] = useState(""),
    [focus, F] = useState(""),
    [edit, E] = useState<Edit>(),
    [revision, R] = useState(0);
  const s = data ?? fixture(),
    p = s.projects.find((x) => x.id === id),
    head = useRef<HTMLHeadingElement>(null);
  function nav(n: number, key = "", t = "") {
    N(n);
    I(key);
    F(t);
    requestAnimationFrame(() => {
      head.current?.focus();
      window.scrollTo(0, 0);
      if (t) document.getElementById("task" + t)?.focus();
    });
  }
  function commit(next: Store) {
    save(next);
    D(next);
    E(undefined);
    if (edit?.kind === "reset") {
      R(revision + 1);
      nav(0);
    } else if (edit?.kind === "project" && !p) nav(0, next.projects.at(-1)!.id);
    else if (edit && ["Launched", "Archived", "Active"].includes(edit.kind))
      nav(edit.kind === "Active" ? 0 : 1);
  }
  return (
    <>
      <header>
        <div className="shell">
          <div className="brand">
            <svg viewBox="0 0 40 40" aria-hidden="true">
              <rect width="40" height="40" rx="11" fill="#7854f6" />
              <path d="M8 15L20 8L32 15L20 22Z" fill="white" />
              <path
                d="M9 21L20 27L31 21M9 27L20 33L31 27"
                stroke="#e6dfff"
                fill="none"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
            Implementation Command Center
          </div>
          <nav>
            {["Portfolio", "Closed", "Activity"].map((v, i) => {
              const Icon = [LayoutDashboard, Archive, History][i];
              return (
                <button
                  key={v}
                  aria-pressed={page === i}
                  onClick={() => nav(i)}
                >
                  <Icon />
                  {v}
                </button>
              );
            })}
          </nav>
          <button className="reset" onClick={() => E({ kind: "reset" })}>
            <RotateCcw /> Reset demo
          </button>
        </div>
      </header>
      <main className="shell">
        {!data ? (
          <section className="pad">
            <h1>Demo data unavailable</h1>
            <p>
              Saved data is damaged, incompatible or inaccessible. Enable local
              storage and reset to recover.
            </p>
            <button onClick={() => E({ kind: "reset" })}>
              Restore sample data
            </button>
          </section>
        ) : (
          <>
            {p && (
              <button className="link" onClick={() => nav(page)}>
                <ArrowLeft />
                Back to {page ? "closed projects" : "portfolio"}
              </button>
            )}
            <div className="between heading">
              <div>
                {p && <small>{p.name}</small>}
                <h1 ref={head} tabIndex={-1}>
                  {p ? (
                    <>
                      <Mark p={p} />
                      {p.client}
                    </>
                  ) : (
                    [
                      "Portfolio overview",
                      "Closed implementations",
                      "Portfolio activity",
                    ][page]
                  )}
                </h1>
              </div>
              <div className="row wrap">
                <button onClick={() => E({ kind: "date" })}>
                  <CalendarDays />
                  <span className="muted">Scenario date</span>
                  {fmt(s.date, true)}
                </button>
                {((!p && !page) || p?.life === "Active") && (
                  <button
                    className="primary"
                    onClick={() => E({ kind: "project" })}
                  >
                    {p ? (
                      <>
                        <Pencil />
                        Edit project
                      </>
                    ) : (
                      <>
                        <Plus />
                        New project
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
            {page === 2 ? (
              <Log s={s} />
            ) : (
              <>
                <div hidden={!!p}>
                  <Portfolio
                    key={page + "-" + revision}
                    closed={page === 1}
                    s={s}
                    go={(x, t) => nav(page, x.id, t?.id)}
                  />
                </div>
                {p && <Detail key={id} p={p} s={s} edit={E} focus={focus} />}
              </>
            )}
            <footer>
              <Database /> Fictional demo · Changes saved in this browser · All
              follow-ups simulated
            </footer>
          </>
        )}
      </main>
      {edit && (
        <Editor
          s={s}
          p={p}
          e={edit}
          close={() => E(undefined)}
          commit={commit}
          record={(next) => {
            save(next);
            D(next);
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
