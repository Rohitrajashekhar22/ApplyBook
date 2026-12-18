import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { api, day, pretty, Brand, Icon, StatArt } from "./shared";
import { Login, Editor } from "./Forms";
import "./style.css";

function Filter({ label, value, options, change, icon }) {
  return (
    <div className="filter">
      <Icon name={icon} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o || "All stages"}
          </option>
        ))}
      </select>
      <Icon name="down" />
    </div>
  );
}
function Row({ job, edit }) {
  const { company, role, location, stage, applied, action, due } = job;
  const color = [...company].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 6;
  return (
    <tr onClick={edit}>
      <td>
        <button
          className="company"
          onClick={(e) => {
            e.stopPropagation();
            edit();
          }}
        >
          <span className={"mark m" + color}>{company[0].toUpperCase()}</span>
          {company}
        </button>
      </td>
      <td>
        {role}
        <small>{location}</small>
      </td>
      <td>
        <span className={"pill " + stage}>{stage}</span>
      </td>
      <td>{pretty(applied)}</td>
      <td>
        {action || "—"}
        {due && (
          <small className={due < day() ? "danger" : ""}>
            {due < day() ? "Overdue · " : ""}
            {due === day()
              ? "Today"
              : due === day(1)
                ? "Tomorrow"
                : pretty(due)}
          </small>
        )}
      </td>
      <td>
        <Icon name="arrow" />
      </td>
    </tr>
  );
}
const initial = {
  view: "Applications",
  stage: "",
  sort: "Newest",
  q: "",
  page: 1,
};
function Dashboard({ user, logout }) {
  const [filters, set] = useState(initial),
    [data, update] = useState(null),
    [error, report] = useState("");
  const [editor, edit] = useState(null),
    [revision, reload] = useState(0);
  const { view, stage, q, page, sort } = filters;
  const [loadingSamples, setLoading] = useState(false);
  async function addExamples() {
    if (
      !confirm(
        "Save 12 fictional applications to this account? You can archive each one individually.",
      )
    )
      return;
    setLoading(true);
    try {
      for (const [
        i,
        [company, role, stage, location, action, offset],
      ] of examples.entries()) {
        await api("jobs", "POST", {
          company,
          role,
          stage,
          location,
          action,
          due: action ? day(offset) : "",
          applied: day(-i - 1),
        });
      }
      reload(revision + 1);
    } catch (e) {
      report(
        "Sample import stopped. Some entries may have been saved. " + e.message,
      );
    } finally {
      setLoading(false);
    }
  }
  const query = new URLSearchParams(filters).toString();
  const change = (values) => set({ ...filters, page: 1, ...values });
  useEffect(() => {
    let active = true;
    const timer = setTimeout(
      async () => {
        try {
          const result = await api("jobs?" + query);
          if (!active) return;
          if (!result.rows.length && page > 1) {
            change({ page: page - 1 });
            return;
          }
          update(result);
          report("");
        } catch (e) {
          if (active) report(e.message);
        }
      },
      q ? 200 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, revision]);
  return (
    <>
      <header>
        <div className="wrap line">
          <Brand />
          <nav>
            {["Applications", "Follow-ups", "Archive"].map((name, i) => (
              <button
                key={name}
                className={view === name ? "active" : ""}
                onClick={() =>
                  set({
                    ...initial,
                    view: name,
                    sort: i === 1 ? "Next step" : "Newest",
                  })
                }
              >
                <Icon name={["book", "calendar", "archive"][i]} />
                {name}
              </button>
            ))}
          </nav>
          <div className="account">
            <span title={user.email}>{user.name}</span>
            <button
              aria-label="Sign out"
              title="Sign out"
              onClick={async () => {
                try {
                  await api("logout", "POST", {});
                  logout();
                } catch (e) {
                  report(e.message);
                }
              }}
            >
              <Icon name="logout" />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="line heading">
          <h1>{view}</h1>
          <button className="primary" disabled={!data} onClick={() => edit({})}>
            <Icon name="plus" />
            Add application
          </button>
        </div>
        {error && (
          <p role="alert">
            {error} <button onClick={() => reload(revision + 1)}>Retry</button>
          </p>
        )}
        {!data && !error && <p>Loading applications…</p>}
        {data && (
          <>
            {view === "Applications" && (
              <section className="stats">
                {["All", "Applied", "Interview", "Offer"].map((s, i) => (
                  <button
                    key={s}
                    aria-pressed={stage === (i ? s : "")}
                    className={"stat s" + i}
                    onClick={() =>
                      change({ stage: stage === s || !i ? "" : s })
                    }
                  >
                    <span>
                      {
                        [
                          "Total applications",
                          "Applied",
                          "Interviews",
                          "Offers",
                        ][i]
                      }
                      <b>{data.stats[s] || 0}</b>
                    </span>
                    <StatArt index={i} />
                  </button>
                ))}
              </section>
            )}
            <section className="panel">
              <div className="tools">
                <label className="search">
                  <Icon name="search" />
                  <input
                    type="search"
                    maxLength="100"
                    aria-label="Search applications"
                    placeholder="Search company, role or location"
                    value={q}
                    onChange={(e) => change({ q: e.target.value })}
                  />
                </label>
                <Filter
                  label="Stage filter"
                  icon="filter"
                  options={["", ...data.stages]}
                  value={stage}
                  change={(stage) => change({ stage })}
                />
                <Filter
                  label="Sort by"
                  icon="sort"
                  options={["Newest", "Oldest", "Company", "Next step"]}
                  value={sort}
                  change={(sort) => change({ sort })}
                />
                <a href={"/api/export?" + query} className="export" download>
                  <Icon name="export" />
                  Export CSV
                </a>
              </div>
              {data.total ? (
                <table>
                  <thead>
                    <tr>
                      {[
                        "Company",
                        "Role",
                        "Stage",
                        "Applied on",
                        "Next step",
                        "",
                      ].map((s) => (
                        <th key={s}>{s}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((job) => (
                      <Row key={job._id} job={job} edit={() => edit(job)} />
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="empty">
                  <StatArt index={0} />
                  <h2>
                    {q || stage
                      ? "No matching applications"
                      : view === "Archive"
                        ? "Your archive is empty"
                        : view === "Follow-ups"
                          ? "No follow-ups scheduled"
                          : "Track your first application"}
                  </h2>
                  {q || stage ? (
                    <button onClick={() => change({ q: "", stage: "" })}>
                      Clear filters
                    </button>
                  ) : (
                    <p>
                      {view === "Archive"
                        ? "Open an application and choose Archive to move it here."
                        : view === "Follow-ups"
                          ? "Add a next step and date to an application to see it here."
                          : "Choose Add application to save a role and plan your next step."}
                    </p>
                  )}
                  {!q &&
                    !stage &&
                    view === "Applications" &&
                    !data.stats.All && (
                      <button disabled={loadingSamples} onClick={addExamples}>
                        {loadingSamples
                          ? "Loading…"
                          : "Load 12 sample applications"}
                      </button>
                    )}
                </div>
              )}
              {data.total > 0 && (
                <footer className="line">
                  <span>
                    {(page - 1) * data.size + 1}–
                    {Math.min(page * data.size, data.total)} of {data.total}{" "}
                    applications
                  </span>
                  <div>
                    <button
                      disabled={page === 1}
                      onClick={() => change({ page: page - 1 })}
                    >
                      Previous
                    </button>
                    <button
                      disabled={page * data.size >= data.total}
                      onClick={() => change({ page: page + 1 })}
                    >
                      Next
                    </button>
                  </div>
                </footer>
              )}
            </section>
            {editor && (
              <Editor
                job={editor}
                stages={data.stages}
                close={() => {
                  edit(null);
                  reload(revision + 1);
                }}
                refresh={(created) => {
                  edit(null);
                  if (created) set(initial);
                  reload(revision + 1);
                }}
              />
            )}
          </>
        )}
      </main>
    </>
  );
}
function App() {
  const [user, setUser] = useState(),
    [error, setError] = useState("");
  useEffect(() => {
    api("me")
      .then(setUser)
      .catch((e) => {
        if (!e.message.startsWith("Sign in")) setError(e.message);
        setUser(null);
      });
  }, []);
  if (user === undefined) return null;
  return user ? (
    <Dashboard user={user} logout={() => setUser(null)} />
  ) : (
    <Login initialError={error} onLogin={setUser} />
  );
}
createRoot(document.getElementById("root")).render(<App />);
