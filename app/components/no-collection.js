import { h } from "preact";

export function NoCollection({ onCreateCollection }) {
  return h(
    "section",
    { class: "no-collection", "aria-labelledby": "welcome-title" },
    [
      h("h1", { id: "welcome-title" }, "Start mapping the points"),
      h(
        "p",
        null,
        "Create a collection to start recording GPS locations and organising your field points.",
      ),
      h(
        "button",
        { type: "button", onClick: onCreateCollection },
        "+ Create your first collection",
      ),
    ],
  );
}
