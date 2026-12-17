import { describe, expect, it, vi } from "vitest";
import { NoCollection } from "./no-collection.jsx";

describe("NoCollection", () => {
  it("renders the first-time welcome content", () => {
    const component = NoCollection({ onCreateCollection: vi.fn() });
    const [heading, description, button] = component.props.children;
    expect(component.type).toBe("section");
    expect(component.props["aria-labelledby"]).toBe("welcome-title");
    expect(heading.type).toBe("h2");
    expect(heading.props.id).toBe("welcome-title");
    expect(heading.props.children).toBe("Start mapping the points");
    expect(description.type).toBe("p");
    expect(button.type).toBe("button");
    expect(button.props.children).toBe("+ Create your first collection");
  });

  it("forwards the create-collection action to the button", () => {
    const onCreateCollection = vi.fn();
    const component = NoCollection({ onCreateCollection });
    component.props.children[2].props.onClick();
    expect(onCreateCollection).toHaveBeenCalledOnce();
  });
});
