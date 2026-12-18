import React from "react";
export async function api(path, method = "GET", data) {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await res.json();
  if (!res.ok) {
    if (res.status === 401 && !["me", "login"].includes(path))
      location.reload();
    throw Error(result.error);
  }
  return result;
}
export function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function pretty(value) {
  const date = new Date(value + "T12:00");
  return date.toLocaleDateString("en-GB", {
    month: "short",
    day: "numeric",
    year:
      date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}
const icons = {
  book: "M6 3h14v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM4 19q0-2 2-2h14M10 3v9l3-2 3 2V3",
  calendar: "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 15l3 3 5-5",
  archive: "M2 4h20v5H2zM4 9v11h16V9M10 13h4",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  plus: "M12 4v16M4 12h16",
  close: "M5 5l14 14M19 5 5 19",
  arrow: "M9 6l6 6-6 6",
  down: "M6 9l6 6 6-6",
  export: "M12 2v13m-5-5 5 5 5-5M4 15v6h16v-6",
  sort: "M8 20V4L4 8m12-4v16l4-4",
  filter: "M3 8h9m4 0h5M3 16h4m4 0h10M12 6h4v4h-4zM7 14h4v4H7z",
  logout: "M10 4H4v16h6m-1-8h12l-5-5m5 5-5 5",
};
export function Icon({ name }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}
export function Brand() {
  return (
    <strong className="brand">
      <span>
        <Icon name="book" />
      </span>
      Applybook
    </strong>
  );
}
export function StatArt({ index }) {
  const paths = [
    "M9 22V12h17l6 6h20v28H9ZM9 46l5-22h43l-5 22M21 31h16",
    "M6 29 55 8 39 51 28 36 55 8 21 32ZM21 32l1 13 6-9",
    "M6 12h37v25H22L11 46v-9H6ZM43 23h12v22h-5v7l-9-7H28v-8M15 21h19m-19 7h11",
    "M16 9h30v14a15 15 0 0 1-30 0ZM16 14H7q0 14 10 14m29-14h9q0 14-10 14M31 38v10m-9 0h18v5H22ZM25 21l4 4 8-8",
  ];
  return (
    <svg className="art" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="25" fill="currentColor" opacity=".1" />
      <g
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="#ffffff72"
      >
        <path d={paths[index]} />
        <path d="M5 4v6M2 7h6M56 50v8m-4-4h8" />
      </g>
    </svg>
  );
}
