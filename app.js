import { h, render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { createCollectionStorage } from "./lib/storage.js";
import { SCREEN } from "./app/constants.js";
import { getInitialScreen } from "./app/util.js";
import { NoCollection } from "./app/components/no-collection.js";
import { Collections } from "./app/components/collection.js";
import "./styles.css";

function App({ storage }) {
  const [state, setState] = useState({
    status: "loading",
    screen: null,
    collections: [],
    selectedCollectionId: null,
    error: null,
  });

  useEffect(() => {
    let isCurrent = true;

    storage.getCollections().then(
      (collections) => {
        if (!isCurrent) return;
        setState({
          status: "ready",
          screen: getInitialScreen(collections),
          collections,
          selectedCollectionId: collections[0]?.id ?? null,
          error: null,
        });
      },
      (error) => {
        if (!isCurrent) return;
        setState({
          status: "error",
          screen: null,
          collections: [],
          selectedCollectionId: null,
          error: error.message || "Could not load collections",
        });
      },
    );

    return () => {
      isCurrent = false;
    };
  }, [storage]);

  if (state.status === "loading") {
    return h("p", { role: "status" }, "Loading collections…");
  }

  if (state.status === "error") {
    return h("p", { role: "alert" }, state.error);
  }

  if (state.screen === SCREEN.NO_COLLECTION) {
    return h(NoCollection, {
      onCreateCollection: () =>
        setState((current) => ({ ...current, screen: SCREEN.CREATE_COLLECTION })),
    });
  }

  return h(Collections, {
    collections: state.collections,
    storage,
    selectedCollectionId: state.selectedCollectionId,
    showCreateForm: state.screen === SCREEN.CREATE_COLLECTION,
    onCollectionsChange: (collections) =>
      setState((current) => ({
        ...current,
        screen: getInitialScreen(collections),
        collections,
        selectedCollectionId: collections.some(({ id }) => id === current.selectedCollectionId)
          ? current.selectedCollectionId
          : collections[0]?.id ?? null,
      })),
    onSelectCollection: (id) =>
      setState((current) => ({ ...current, selectedCollectionId: id })),
    onCancelCreate: () => {
      if (state.collections.length === 0) {
        setState((current) => ({ ...current, screen: SCREEN.NO_COLLECTION }));
      }
    },
  });
}

function startApplication({
  storage = createCollectionStorage(),
  root = document.querySelector("#app"),
} = {}) {
  if (!root) throw new Error("Application root element was not found");
  render(h(App, { storage }), root);
}

if (typeof document !== "undefined") startApplication();
