import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { watchCurrentPosition } from "../lib/location.js";
import { addPoint } from "../lib/points.js";
import { createCollection } from "../lib/collection.js";
import { collectionStrings } from "../strings/strings.js";
import { CreateCollectionForm } from "./create-collection-form.jsx";
import { RenameCollectionForm } from "./rename-collection-form.jsx";


function formatCoordinate(value) {
  return Number.isFinite(value) ? value.toFixed(6) : "—";
}

function getLocationError(error) {
  if (error instanceof TypeError) return "The GPS reading is invalid.";
  switch (error?.code) {
    case 1:
      return "Location permission was denied.";
    case 2:
      return "GPS position is unavailable.";
    case 3:
      return "GPS request timed out. Try again.";
    default:
      return error?.message === "Geolocation is not available"
        ? "GPS is not available on this device."
        : "Could not get a GPS position. Try again.";
  }
}

export function validateCollectionName(
  name,
  collections,
  collectionIdToIgnore = null,
) {
  if (typeof name !== "string" || name.trim() === "") {
    return collectionStrings.nameRequired;
  }

  const normalizedName = name.trim().toLocaleLowerCase();
  if (
    collections.some(
      (collection) =>
        collection.id !== collectionIdToIgnore &&
        collection.name.trim().toLocaleLowerCase() === normalizedName,
    )
  ) {
    return collectionStrings.nameAlreadyExists;
  }

  return null;
}

export function Collections({
  collections = [],
  storage,
  selectedCollectionId,
  onCollectionsChange,
  onSelectCollection,
}) {
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isActionsOpen, setIsActionsOpen] = useState(false);
  const [expandedAction, setExpandedAction] = useState(null);
  const [gps, setGps] = useState({ status: "locating", coordinates: null, error: "" });
  const [isAddingPoint, setIsAddingPoint] = useState(false);
  const [pointFeedback, setPointFeedback] = useState(null);
  const addPointLock = useRef(false);
  const actionsPanelRef = useRef(null);
  const actionsTriggerRef = useRef(null);

  useEffect(() => {
    const stopWatching = watchCurrentPosition({
      onSuccess: (coordinates) =>
        setGps({ status: "available", coordinates, error: "" }),
      onError: (error) =>
        setGps((current) => ({
          ...current,
          status: "unavailable",
          error: getLocationError(error),
        })),
    });

    return stopWatching;
  }, []);

  useEffect(() => {
    setPointFeedback(null);
  }, [selectedCollectionId]);

  useLayoutEffect(() => {
    if (!isActionsOpen) return undefined;

    function handlePointerDown(event) {
      const clickedInsidePanel = actionsPanelRef.current?.contains(event.target);
      const clickedTrigger = actionsTriggerRef.current?.contains(event.target);
      if (!clickedInsidePanel && !clickedTrigger) {
        setIsActionsOpen(false);
        setExpandedAction(null);
        setError("");
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsActionsOpen(false);
        setExpandedAction(null);
        setError("");
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isActionsOpen]);

  const selectedCollection =
    collections.find(({ id }) => id === selectedCollectionId) ??
    collections[0] ??
    null;

  async function handleAddPoint() {
    if (!selectedCollection || !gps.coordinates || isSaving || addPointLock.current) {
      return;
    }

    // Save the exact coordinates currently displayed in the live GPS panel.
    const coordinates = gps.coordinates;
    addPointLock.current = true;
    setIsActionsOpen(false);
    setExpandedAction(null);
    setIsAddingPoint(true);
    setPointFeedback(null);

    try {
      const currentCollection = await storage.getCollection(selectedCollection.id);
      if (!currentCollection) {
        throw new Error("The selected collection no longer exists.");
      }
      const updatedCollection = {
        ...currentCollection,
        points: addPoint(currentCollection.points, coordinates),
      };
      await storage.saveCollection(updatedCollection);
      const addedPoint = updatedCollection.points.at(-1);
      onCollectionsChange(
        collections.map((collection) =>
          collection.id === updatedCollection.id ? updatedCollection : collection,
        ),
      );
      setPointFeedback({ point: addedPoint, collectionName: selectedCollection.name });
    } catch (error) {
      setPointFeedback({
        error:
          error.message === "The selected collection no longer exists."
            ? error.message
            : "Could not save the point. Try again.",
      });
    } finally {
      addPointLock.current = false;
      setIsAddingPoint(false);
    }
  }

  function closeExpandedAction() {
    setExpandedAction(null);
    setError("");
  }

  function toggleAction(action) {
    setError("");
    setExpandedAction((current) => (current === action ? null : action));
  }

  async function refreshCollections(nextSelectedId) {
    const updatedCollections = await storage.getCollections();
    onCollectionsChange(updatedCollections);
    if (updatedCollections.length > 0) {
      const nextSelection =
        updatedCollections.find(({ id }) => id === nextSelectedId) ??
        updatedCollections[0];
      await onSelectCollection(nextSelection.id);
    }
  }

  async function handleCreate(name) {
    const validationError = validateCollectionName(name, collections);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      await storage.saveCollection(createCollection(name.trim()));
      const updatedCollections = await storage.getCollections();
      const createdCollection = updatedCollections.find(
        (collection) =>
          collection.name.trim().toLocaleLowerCase() ===
          name.trim().toLocaleLowerCase(),
      );
      onCollectionsChange(updatedCollections);
      if (createdCollection) await onSelectCollection(createdCollection.id);
      setExpandedAction(null);
      setIsActionsOpen(false);
    } catch (saveError) {
      setError(saveError.message || collectionStrings.createError);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRename(name) {
    if (!selectedCollection) return;
    const validationError = validateCollectionName(
      name,
      collections,
      selectedCollection.id,
    );
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      await storage.saveCollection({
        ...selectedCollection,
        name: name.trim(),
      });
      await refreshCollections(selectedCollection.id);
      setExpandedAction(null);
      setIsActionsOpen(false);
    } catch (saveError) {
      setError(saveError.message || collectionStrings.renameError);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!selectedCollection || collections.length <= 1) return;

    setIsSaving(true);
    setError("");
    try {
      await storage.deleteCollection(selectedCollection.id);
      await refreshCollections(null);
      setExpandedAction(null);
      setIsActionsOpen(false);
    } catch (deleteError) {
      setError(deleteError.message || collectionStrings.deleteError);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section class="collections" aria-label={collectionStrings.workspaceLabel}>
      {selectedCollection && (
        <section
          class="selected-collection"
          aria-label={collectionStrings.selectedCollectionLabel}
        >
          <div class="collection-toolbar-container">
            <div class="collection-toolbar">
              <div class="collection-selector">
                {collections.length > 1 ? (
                  <>
                    <span>{collectionStrings.addPointsPrefix}</span>
                    <select
                      id="collection-select"
                      aria-label={collectionStrings.addPointsLabel(
                        selectedCollection.name,
                      )}
                      value={selectedCollection.id}
                      disabled={isSaving || isAddingPoint}
                      onChange={(event) =>
                        onSelectCollection(Number(event.currentTarget.value))
                      }
                    >
                      {collections.map((collection) => (
                        <option value={collection.id} key={collection.id}>
                          {collection.name}
                        </option>
                      ))}
                    </select>
                    <span>{collectionStrings.collectionSuffix}</span>
                  </>
                ) : (
                  <span class="collection-name">
                    {collectionStrings.addPointsLabel(selectedCollection.name)}
                  </span>
                )}
              </div>

              <button
                type="button"
                class="collection-actions-trigger"
                ref={actionsTriggerRef}
                aria-label={collectionStrings.actionsLabel}
                aria-expanded={isActionsOpen}
                aria-controls="collection-actions-panel"
                disabled={isSaving || isAddingPoint}
                onClick={() => {
                  setIsActionsOpen((open) => !open);
                  setExpandedAction(null);
                  setError("");
                }}
              >
                ⋯
              </button>
            </div>

            {isActionsOpen && (
              <div
                id="collection-actions-panel"
                class="collection-actions-panel"
                ref={actionsPanelRef}
                aria-label={collectionStrings.actionsLabel}
              >
                <section class="collection-action">
                  <button
                    type="button"
                    class="collection-action-trigger"
                    aria-expanded={expandedAction === "create"}
                    aria-controls="create-collection-panel"
                    disabled={isSaving || isAddingPoint}
                    onClick={() => toggleAction("create")}
                  >
                    {collectionStrings.createAction}
                  </button>
                  {expandedAction === "create" && (
                    <div
                      id="create-collection-panel"
                      class="collection-action-content"
                    >
                      <CreateCollectionForm
                        isSaving={isSaving}
                        error={error}
                        onSubmit={handleCreate}
                        onClearError={() => setError("")}
                        onCancel={closeExpandedAction}
                      />
                    </div>
                  )}
                </section>

                <section class="collection-action">
                  <button
                    type="button"
                    class="collection-action-trigger"
                    aria-expanded={expandedAction === "rename"}
                    aria-controls="rename-collection-panel"
                    disabled={isSaving}
                    onClick={() => toggleAction("rename")}
                  >
                    {collectionStrings.renameAction}
                  </button>
                  {expandedAction === "rename" && (
                    <div
                      id="rename-collection-panel"
                      class="collection-action-content"
                    >
                      <RenameCollectionForm
                        key={selectedCollection.id}
                        initialName={selectedCollection.name}
                        isSaving={isSaving}
                        error={error}
                        onSubmit={handleRename}
                        onClearError={() => setError("")}
                        onCancel={closeExpandedAction}
                      />
                    </div>
                  )}
                </section>

                <section class="collection-action">
                  <button
                    type="button"
                    class="collection-action-trigger"
                    aria-expanded={expandedAction === "delete"}
                    aria-controls="delete-collection-panel"
                    disabled={isSaving || collections.length <= 1}
                    title={
                      collections.length <= 1
                        ? collectionStrings.lastCollectionDeleteDescription
                        : undefined
                    }
                    onClick={() => toggleAction("delete")}
                  >
                    {collectionStrings.deleteAction}
                  </button>
                  {expandedAction === "delete" && (
                    <div
                      id="delete-collection-panel"
                      class="collection-action-content"
                    >
                      <p>
                        {collectionStrings.deleteConfirmation(
                          selectedCollection.name,
                        )}
                      </p>
                      {error && <p role="alert">{error}</p>}
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={handleDelete}
                      >
                        {isSaving
                          ? collectionStrings.deletingAction
                          : collectionStrings.confirmDeleteAction}
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={closeExpandedAction}
                      >
                        {collectionStrings.cancelAction}
                      </button>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>

          <div class="gps-capture" aria-label="GPS point capture">
            <div class="gps-coordinates" aria-live="polite">
              <span class="gps-status" role="status">
                {gps.status === "locating"
                  ? "Locating…"
                  : gps.status === "available"
                    ? "GPS available"
                    : gps.error}
              </span>
              <span>Latitude: {formatCoordinate(gps.coordinates?.latitude)}</span>
              <span>Longitude: {formatCoordinate(gps.coordinates?.longitude)}</span>
            </div>
            <button
              type="button"
              class="add-point-button"
              aria-label="Add point"
              disabled={!gps.coordinates || isAddingPoint || isSaving}
              onClick={handleAddPoint}
            >
              {isAddingPoint ? "Adding…" : "Add point"}
            </button>
          </div>

          <p class="collection-points-count" aria-live="polite">
            {collectionStrings.pointsCount(selectedCollection.points.length)}
          </p>
          {pointFeedback?.point && (
            <div class="point-feedback" role="status" aria-live="polite">
              <strong>
                Added {pointFeedback.point.name} to {pointFeedback.collectionName}
              </strong>
              <span>Latitude: {formatCoordinate(pointFeedback.point.latitude)}</span>
              <span>Longitude: {formatCoordinate(pointFeedback.point.longitude)}</span>
            </div>
          )}
          {pointFeedback?.error && <p role="alert">{pointFeedback.error}</p>}
        </section>
      )}
    </section>
  );
}
