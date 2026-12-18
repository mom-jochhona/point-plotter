import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { createCollection } from "./js/lib/collection.js";
import { createCollectionStorage } from "./js/lib/storage.js";
import { commonStrings } from "./js/strings/strings.js";
import { Collections } from "./js/components/collection.jsx";
import "./style.css";

const SELECTED_COLLECTION_SETTING = "selectedCollectionId";
const DEFAULT_COLLECTION_NAME = "My Collection";

function App({ storage }) {
  const [state, setState] = useState({
    status: "loading",
    collections: [],
    selectedCollectionId: null,
    error: null,
  });

  useEffect(() => {
    let isCurrent = true;

    Promise.all([
      storage.getCollections(),
      storage.getSetting(SELECTED_COLLECTION_SETTING),
    ])
      .then(async ([savedCollections, savedSelectedId]) => {
        let collections = savedCollections;

        if (collections.length === 0) {
          await storage.saveCollection(
            createCollection(DEFAULT_COLLECTION_NAME),
          );
          collections = await storage.getCollections();
        }

        if (!isCurrent) return;

        const selectedCollectionId = collections.some(
          ({ id }) => id === savedSelectedId,
        )
          ? savedSelectedId
          : collections[0].id;

        setState({
          status: "ready",
          collections,
          selectedCollectionId,
          error: null,
        });

        if (selectedCollectionId !== savedSelectedId) {
          storage
            .saveSetting(SELECTED_COLLECTION_SETTING, selectedCollectionId)
            .catch(() => {});
        }
      })
      .catch((error) => {
        if (!isCurrent) return;
        setState({
          status: "error",
          collections: [],
          selectedCollectionId: null,
          error: error.message || commonStrings.couldNotLoadCollections,
        });
      });

    return () => {
      isCurrent = false;
    };
  }, [storage]);

  function selectCollection(id) {
    setState((current) => ({ ...current, selectedCollectionId: id }));
    storage.saveSetting(SELECTED_COLLECTION_SETTING, id).catch(() => {});
  }

  if (state.status === "loading") {
    return <p role="status">{commonStrings.loadingCollections}</p>;
  }
  if (state.status === "error") return <p role="alert">{state.error}</p>;

  return (
    <Collections
      collections={state.collections}
      storage={storage}
      selectedCollectionId={state.selectedCollectionId}
      onCollectionsChange={(collections) => {
        const selectedCollectionId = collections.some(
          ({ id }) => id === state.selectedCollectionId,
        )
          ? state.selectedCollectionId
          : (collections[0]?.id ?? null);

        setState((current) => ({
          ...current,
          collections,
          selectedCollectionId,
        }));

        if (selectedCollectionId === null) {
          storage.deleteSetting(SELECTED_COLLECTION_SETTING).catch(() => {});
        } else {
          storage
            .saveSetting(SELECTED_COLLECTION_SETTING, selectedCollectionId)
            .catch(() => {});
        }
      }}
      onSelectCollection={selectCollection}
    />
  );
}

function startApplication({
  storage = createCollectionStorage(),
  root = document.querySelector("#app"),
} = {}) {
  if (!root) throw new Error("Application root element was not found");
  render(<App storage={storage} />, root);
}

if (typeof document !== "undefined") startApplication();
