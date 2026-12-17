import { describe, expect, it } from "vitest";
import { Collections } from "./collection.js";

describe("Collections", () => {
  it("renders the collections heading and singular count", () => {
    const component = Collections({ count: 1 });
    const [heading, summary] = component.props.children;

    expect(component.type).toBe("section");
    expect(component.props["aria-labelledby"]).toBe("collections-title");
    expect(heading.type).toBe("h1");
    expect(heading.props.children).toBe("Your collections");
    expect(summary.props.children).toBe("1 collection available.");
  });

  it("renders a plural count when multiple collections exist", () => {
    const component = Collections({ count: 2 });
    const summary = component.props.children[1];

    expect(summary.props.children).toBe("2 collections available.");
  });
});
