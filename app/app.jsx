import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { createCollectionStorage } from "./js/lib/storage.js";
import { SCREEN } from "./js/constants.js";
import { getInitialScreen } from "./js/util.js";
import { commonStrings } from "./js/strings/strings.js";
import { NoCollection } from "./js/components/no-collection.jsx";
import { Collections } from "./js/components/collection.jsx";
import "./style.css";

const SELECTED_COLLECTION_SETTING = "selectedCollectionId";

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
    Promise.all([
      storage.getCollections(),
      storage.getSetting(SELECTED_COLLECTION_SETTING),
    ]).then(
      ([collections, savedSelectedId]) => {
        if (!isCurrent) return;
        const selectedCollectionId = collections.some(
          ({ id }) => id === savedSelectedId,
        )
          ? savedSelectedId
          : (collections[0]?.id ?? null);

        setState({
          status: "ready",
          screen: getInitialScreen(collections),
          collections,
          selectedCollectionId,
          error: null,
        });

        if (selectedCollectionId === null) {
          storage.deleteSetting(SELECTED_COLLECTION_SETTING).catch(() => {});
        } else if (selectedCollectionId !== savedSelectedId) {
          storage
            .saveSetting(SELECTED_COLLECTION_SETTING, selectedCollectionId)
            .catch(() => {});
        }
      },
      (error) => {
        if (!isCurrent) return;
        setState({
          status: "error",
          screen: null,
          collections: [],
          selectedCollectionId: null,
          error: error.message || commonStrings.couldNotLoadCollections,
        });
      },
    );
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

  if (state.screen === SCREEN.NO_COLLECTION) {
    return (
      <NoCollection
        onCreateCollection={() =>
          setState((current) => ({
            ...current,
            screen: SCREEN.CREATE_COLLECTION,
          }))
        }
      />
    );
  }

  return (
    <Collections
      collections={state.collections}
      storage={storage}
      selectedCollectionId={state.selectedCollectionId}
      showCreateForm={state.screen === SCREEN.CREATE_COLLECTION}
      onCollectionsChange={(collections) => {
        const selectedCollectionId = collections.some(
          ({ id }) => id === state.selectedCollectionId,
        )
          ? state.selectedCollectionId
          : (collections[0]?.id ?? null);

        setState((current) => ({
          ...current,
          screen: getInitialScreen(collections),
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
      onCancelCreate={() => {
        if (state.collections.length === 0) {
          setState((current) => ({ ...current, screen: SCREEN.NO_COLLECTION }));
        }
      }}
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
