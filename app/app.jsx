import { render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { createCollection } from "./js/lib/collection.js";
import { createCollectionStorage } from "./js/lib/storage.js";
import { commonStrings } from "./js/strings/strings.js";
import { Collections } from "./js/components/collection.jsx";
import "./style.css";

const SELECTED_COLLECTION_SETTING = "selectedCollectionId";
const DEFAULT_COLLECTION_NAME = "Default";

function App({ storage }) {
  const [state, setState] = useState({
    status: "loading",
    collections: [],
    selectedCollectionId: null,
    error: null,
  });
  const selectionSaveQueue = useRef(Promise.resolve());

  function saveSelectedCollection(id) {
    selectionSaveQueue.current = selectionSaveQueue.current
      .catch(() => {})
      .then(() => storage.saveSetting(SELECTED_COLLECTION_SETTING, id));

    return selectionSaveQueue.current;
  }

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
          saveSelectedCollection(selectedCollectionId).catch(() => {});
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
    return saveSelectedCollection(id);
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
        setState((current) => ({
          ...current,
          collections,
          selectedCollectionId: collections.some(
            ({ id }) => id === current.selectedCollectionId,
          )
            ? current.selectedCollectionId
            : (collections[0]?.id ?? null),
        }));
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
