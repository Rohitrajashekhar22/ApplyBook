import React, { useState, useRef, useEffect } from "react";
import { api, day, Brand, Icon } from "./shared";
export function Login({ onLogin, initialError }) {
  const [signup, setSignup] = useState(false),
    [error, setError] = useState(initialError),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      onLogin(
        await api(
          signup ? "register" : "login",
          "POST",
          Object.fromEntries(new FormData(e.target)),
        ),
      );
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <main className="auth">
      <Brand />
      <form onSubmit={submit}>
        <h1>{signup ? "Create your account" : "Welcome back"}</h1>
        <p>Keep your applications and follow-ups in one place.</p>
        {signup && (
          <label>
            Name
            <input required name="name" maxLength="50" autoComplete="name" />
          </label>
        )}
        <label>
          Email
          <input type="email" name="email" required autoComplete="email" />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            required
            minLength="8"
            maxLength="128"
            autoComplete={signup ? "new-password" : "current-password"}
            placeholder="At least 8 characters"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">
          {signup ? "Create account" : "Sign in"}
        </button>
        <button
          type="button"
          onClick={() => {
            setSignup(!signup);
            setError("");
          }}
        >
          {signup ? "Already registered? Sign in" : "New here? Create account"}
        </button>
      </form>
    </main>
  );
}
export function Editor({ job, stages, close, refresh }) {
  const ref = useRef();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [action, setAction] = useState(job.action || ""),
    [due, setDue] = useState(job.due || "");
  useEffect(() => {
    ref.current.showModal();
  }, []);
  async function save(values, remove = false) {
    setBusy(true);
    try {
      if (job._id)
        await api("jobs/" + job._id, remove ? "DELETE" : "PATCH", {
          ...values,
          version: job.version,
        });
      else await api("jobs", "POST", values);
      refresh(!job._id);
    } catch (e) {
      setBusy(false);
      setError(e.message);
    }
  }
  function input(name, label, maxLength, required = false, type = "text") {
    return (
      <label>
        {label}
        <input
          name={name}
          required={required}
          maxLength={maxLength}
          type={type}
          defaultValue={job[name]}
        />
      </label>
    );
  }
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="line">
        <h2>
          {job.archived
            ? "Archived application"
            : job._id
              ? "Edit application"
              : "Add application"}
        </h2>
        <button aria-label="Close" onClick={close}>
          <Icon name="close" />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(Object.fromEntries(new FormData(e.target)));
        }}
      >
        <fieldset disabled={busy || job.archived}>
          <div className="pair">
            {input("company", "Company", 80, true)}
            {input("role", "Job title", 100, true)}
          </div>
          <div className="pair">
            <label>
              Stage
              <select name="stage" defaultValue={job.stage}>
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Applied on
              <input
                required
                type="date"
                name="applied"
                defaultValue={job.applied || day()}
              />
            </label>
          </div>
          <div className="pair">
            {input("location", "Location", 80)}
            {input("link", "Job link", 1000, false, "url")}
          </div>
          {job.link && (
            <a href={job.link} target="_blank" rel="noreferrer">
              Open job posting ↗
            </a>
          )}
          <div className="pair">
            <label>
              Next step
              <input
                name="action"
                value={action}
                required={!!due}
                onChange={(e) => setAction(e.target.value)}
                maxLength="100"
                placeholder="e.g. Email recruiter"
              />
            </label>
            <label>
              Follow-up date
              <input
                type="date"
                name="due"
                value={due}
                required={!!action}
                onChange={(e) => setDue(e.target.value)}
              />
            </label>
          </div>
          {(action || due) && (
            <button
              className="clear"
              type="button"
              onClick={() => {
                setAction("");
                setDue("");
              }}
            >
              Clear follow-up
            </button>
          )}
          <label>
            Notes
            <textarea
              name="notes"
              rows="3"
              maxLength="3000"
              defaultValue={job.notes}
            />
          </label>
        </fieldset>
        {job.history && (
          <details>
            <summary>Activity history</summary>
            {[...job.history].reverse().map((h, i) => (
              <p key={i}>
                {h.event} · {new Date(h.at).toLocaleString()}
              </p>
            ))}
          </details>
        )}
        {error && <p role="alert">{error}</p>}
        <footer className="line">
          {job._id ? (
            <button
              disabled={busy}
              className="danger"
              type="button"
              onClick={() =>
                job.archived
                  ? confirm("Permanently delete this application?") &&
                    save({}, true)
                  : save({ archived: true })
              }
            >
              {job.archived ? "Delete permanently" : "Archive"}
            </button>
          ) : (
            <button type="button" onClick={close}>
              Cancel
            </button>
          )}
          {job.archived ? (
            <button
              disabled={busy}
              className="primary"
              type="button"
              onClick={() => save({ archived: false })}
            >
              Restore
            </button>
          ) : (
            <button disabled={busy} className="primary">
              {job._id ? "Save changes" : "Add application"}
            </button>
          )}
        </footer>
      </form>
    </dialog>
  );
}
