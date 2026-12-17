import { h } from "preact";

export function Collections({ count }) {
  return h(
    "section",
    { class: "collections", "aria-labelledby": "collections-title" },
    [
      h("h1", { id: "collections-title" }, "Your collections"),
      h("p", null, `${count} ${count === 1 ? "collection" : "collections"} available.`),
    ],
  );
}
