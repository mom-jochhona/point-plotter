import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { watchCurrentPosition } from "../lib/location.js";
import { addPoint, deletePoint } from "../lib/points.js";
import { getDistanceMeters, isAccuratePosition } from "../lib/tracking.js";
import { renamePoint } from "../lib/naming.js";
import { findNearestPoint } from "../lib/geometry.js";
import { createCollection } from "../lib/collection.js";
import { collectionStrings } from "../strings/strings.js";
import { CreateCollectionForm } from "./create-collection-form.jsx";
import { RenameCollectionForm } from "./rename-collection-form.jsx";
import { PointPlot } from "./point-plot.jsx";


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
  const [selectedPointName, setSelectedPointName] = useState(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [pointActionError, setPointActionError] = useState("");
  const [confirmPointDelete, setConfirmPointDelete] = useState(false);
  const addPointLock = useRef(false);
  const actionsPanelRef = useRef(null);
  const actionsTriggerRef = useRef(null);
  const trackingWatchRef = useRef(null);
  const trackingPositionRef = useRef(null);
  const trackingSaveLock = useRef(false);
  const trackingSessionRef = useRef(0);
  const wakeLockRef = useRef(null);
  const [trackingStatus, setTrackingStatus] = useState("idle");
  const [trackingInterval, setTrackingInterval] = useState("1");
  const [keepScreenAwake, setKeepScreenAwake] = useState(false);
  const [trackingMessage, setTrackingMessage] = useState("");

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
    return () => {
      trackingSessionRef.current += 1;
      if (trackingWatchRef.current !== null) {
        navigator.geolocation?.clearWatch(trackingWatchRef.current);
      }
      wakeLockRef.current?.release?.();
    };
  }, []);

  useEffect(() => {
    function stopForBackground() {
      if (document.visibilityState !== "visible" && trackingStatus !== "idle") {
        trackingSessionRef.current += 1;
        if (trackingWatchRef.current !== null) {
          navigator.geolocation?.clearWatch(trackingWatchRef.current);
          trackingWatchRef.current = null;
        }
        trackingPositionRef.current = null;
        setTrackingStatus("idle");
        setKeepScreenAwake(false);
        wakeLockRef.current?.release?.();
        wakeLockRef.current = null;
        setTrackingMessage("Tracking stopped because the app left the foreground.");
      }
    }
    document.addEventListener("visibilitychange", stopForBackground);
    return () => document.removeEventListener("visibilitychange", stopForBackground);
  }, [trackingStatus]);

  useEffect(() => {
    if (trackingStatus !== "idle") stopTracking();
    setPointFeedback(null);
    setSelectedPointName(null);
    setPointActionError("");
    setConfirmPointDelete(false);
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


  function releaseWakeLock() {
    wakeLockRef.current?.release?.();
    wakeLockRef.current = null;
  }

  async function toggleKeepScreenAwake(enabled) {
    setKeepScreenAwake(enabled);
    setTrackingMessage("");
    if (!enabled) {
      releaseWakeLock();
      return;
    }
    if (!("wakeLock" in navigator)) {
      setKeepScreenAwake(false);
      setTrackingMessage("Keeping the screen awake is not supported by this browser.");
      return;
    }
    try {
      wakeLockRef.current = await navigator.wakeLock.request("screen");
      wakeLockRef.current.addEventListener("release", () => {
        wakeLockRef.current = null;
        setKeepScreenAwake(false);
      }, { once: true });
    } catch {
      setKeepScreenAwake(false);
      setTrackingMessage("Could not keep the screen awake. Check browser permissions.");
    }
  }

  function stopTracking({ reset = true } = {}) {
    trackingSessionRef.current += 1;
    if (trackingWatchRef.current !== null) {
      navigator.geolocation?.clearWatch(trackingWatchRef.current);
      trackingWatchRef.current = null;
    }
    if (reset) trackingPositionRef.current = null;
    setTrackingStatus("idle");
    setKeepScreenAwake(false);
    releaseWakeLock();
  }

  function pauseTracking() {
    if (trackingWatchRef.current !== null) {
      navigator.geolocation?.clearWatch(trackingWatchRef.current);
      trackingWatchRef.current = null;
    }
    trackingSessionRef.current += 1;
    setTrackingStatus("paused");
    setKeepScreenAwake(false);
    releaseWakeLock();
  }

  function startTracking({ resume = false } = {}) {
    if (!selectedCollection || !navigator.geolocation?.watchPosition) {
      setTrackingMessage("GPS tracking is not available on this device.");
      return;
    }
    if (!resume) trackingPositionRef.current = null;
    setTrackingMessage("");
    const session = ++trackingSessionRef.current;
    setTrackingStatus("running");
    trackingWatchRef.current = navigator.geolocation.watchPosition(
      async (position) => {
        if (session !== trackingSessionRef.current || document.visibilityState !== "visible") return;
        const { latitude, longitude, accuracy } = position.coords ?? {};
        if (
          !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
          !Number.isFinite(longitude) || longitude < -180 || longitude > 180
        ) return;
        if (!isAccuratePosition(position)) {
          setTrackingMessage("Waiting for a GPS reading with accuracy of 10 metres or better.");
          return;
        }
        const coordinates = { latitude, longitude };
        const previous = trackingPositionRef.current;
        if (previous && getDistanceMeters(previous, coordinates) < Number(trackingInterval)) {
          return;
        }
        if (trackingSaveLock.current) return;
        trackingSaveLock.current = true;
        try {
          const currentCollection = await storage.getCollection(selectedCollection.id);
          if (session !== trackingSessionRef.current) return;
          if (!currentCollection) throw new Error("The selected collection no longer exists.");
          const updatedCollection = {
            ...currentCollection,
            points: addPoint(currentCollection.points, coordinates),
          };
          await storage.saveCollection(updatedCollection);
          if (session !== trackingSessionRef.current) return;
          trackingPositionRef.current = coordinates;
          const latestCollections = await storage.getCollections();
          if (session !== trackingSessionRef.current) return;
          onCollectionsChange(latestCollections);
          setTrackingMessage(`Recorded ${updatedCollection.points.at(-1).name}.`);
        } catch {
          setTrackingMessage("Could not save a tracked point. Tracking remains active.");
        } finally {
          trackingSaveLock.current = false;
        }
      },
      (locationError) => {
        if (session === trackingSessionRef.current) setTrackingMessage(getLocationError(locationError));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
  }

  async function handleAddPoint() {
    if (
      !selectedCollection ||
      gps.status !== "available" ||
      !gps.coordinates ||
      isSaving ||
      addPointLock.current
    ) {
      return;
    }

    // Save the exact coordinates currently displayed in the live GPS panel.
    const coordinates = gps.coordinates;
    const nearestPoint = findNearestPoint(
      coordinates,
      selectedCollection.points,
    );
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
      setSelectedPointName(addedPoint.name);
      setRenameDraft(addedPoint.name);
      setPointActionError("");
      setConfirmPointDelete(false);
      onCollectionsChange(
        collections.map((collection) =>
          collection.id === updatedCollection.id ? updatedCollection : collection,
        ),
      );
      setPointFeedback({
        point: addedPoint,
        collectionName: selectedCollection.name,
        nearestPoint,
      });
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

  async function updateSelectedCollectionPoints(nextPoints) {
    if (!selectedCollection) return;
    const updatedCollection = { ...selectedCollection, points: nextPoints };
    await storage.saveCollection(updatedCollection);
    onCollectionsChange(
      collections.map((collection) =>
        collection.id === updatedCollection.id ? updatedCollection : collection,
      ),
    );
  }

  async function handleRenamePoint(event) {
    event.preventDefault();
    if (!selectedCollection || !selectedPointName) return;

    const nextName = renameDraft.trim();
    if (!nextName) {
      setPointActionError("Enter a point name.");
      return;
    }
    if (
      selectedCollection.points.some(
        (point) => point.name.toLocaleLowerCase() === nextName.toLocaleLowerCase()
          && point.name !== selectedPointName,
      )
    ) {
      setPointActionError("A point with this name already exists.");
      return;
    }

    const pointIndex = selectedCollection.points.findIndex(
      (point) => point.name === selectedPointName,
    );
    if (pointIndex < 0) return;

    setIsSaving(true);
    setPointActionError("");
    try {
      const nextPoints = renamePoint(selectedCollection.points, pointIndex, nextName);
      await updateSelectedCollectionPoints(nextPoints);
      setSelectedPointName(nextName);
      setRenameDraft(nextName);
    } catch {
      setPointActionError("Could not rename the point. Try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeletePoint() {
    if (!selectedCollection || !selectedPointName) return;
    const pointIndex = selectedCollection.points.findIndex(
      (point) => point.name === selectedPointName,
    );
    if (pointIndex < 0) return;

    setIsSaving(true);
    setPointActionError("");
    try {
      await updateSelectedCollectionPoints(
        deletePoint(selectedCollection.points, pointIndex),
      );
      setSelectedPointName(null);
      setRenameDraft("");
      setConfirmPointDelete(false);
    } catch {
      setPointActionError("Could not delete the point. Try again.");
    } finally {
      setIsSaving(false);
    }
  }

  function handleSelectPoint(point) {
    setSelectedPointName(point.name);
    setRenameDraft(point.name);
    setPointActionError("");
    setConfirmPointDelete(false);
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
                      disabled={isSaving || isAddingPoint || trackingStatus !== "idle"}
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
              disabled={gps.status !== "available" || !gps.coordinates || isAddingPoint || isSaving || trackingStatus !== "idle"}
              onClick={handleAddPoint}
            >
              {isAddingPoint ? "Adding…" : "Add point"}
            </button>
          </div>

          <section class="tracking-controls" aria-label="Continuous tracking">
            <h2>Continuous tracking</h2>
            <div class="tracking-settings">
              <label for="tracking-distance">Distance interval (metres)</label>
              <input
                id="tracking-distance"
                type="number"
                min="0.5"
                max="100"
                step="0.5"
                value={trackingInterval}
                disabled={trackingStatus !== "idle" || trackingStatus === "paused"}
                onInput={(event) => setTrackingInterval(event.currentTarget.value)}
              />
            </div>
            <div class="tracking-actions">
              {trackingStatus === "idle" ? (
                <button type="button" onClick={() => startTracking()} disabled={!selectedCollection || isSaving || isAddingPoint || !Number.isFinite(Number(trackingInterval)) || Number(trackingInterval) <= 0 || Number(trackingInterval) > 100}>
                  Start tracking
                </button>
              ) : trackingStatus === "running" ? (
                <button type="button" onClick={pauseTracking}>Pause tracking</button>
              ) : (
                <button type="button" onClick={() => startTracking({ resume: true })}>Resume tracking</button>
              )}
              {trackingStatus !== "idle" && (
                <button type="button" onClick={() => stopTracking()}>Stop tracking</button>
              )}
            </div>
            <label class="keep-awake-option">
              <input
                type="checkbox"
                checked={keepScreenAwake}
                disabled={trackingStatus !== "running"}
                onChange={(event) => toggleKeepScreenAwake(event.currentTarget.checked)}
              />
              Keep screen awake
            </label>
            <p class="tracking-status" role="status">
              {trackingStatus === "running" ? "Tracking active — keep this app in the foreground." : trackingStatus === "paused" ? "Tracking paused." : "Tracking is off."}
            </p>
            {trackingMessage && <p role="status">{trackingMessage}</p>}
            <p class="tracking-note">Readings with GPS accuracy worse than 10 metres are ignored. Tracking stops when the app is hidden.</p>
          </section>

          <p class="collection-points-count" aria-live="polite">
            {collectionStrings.pointsCount(selectedCollection.points.length)}
          </p>

          <PointPlot
            points={selectedCollection.points}
            currentPosition={gps.status === "available" ? gps.coordinates : null}
            collectionName={selectedCollection.name}
            selectedPointName={selectedPointName}
            onSelectPoint={handleSelectPoint}
          />

          {selectedCollection.points.some(
            (point) => point.name === selectedPointName,
          ) && (
            <section class="selected-point-panel" aria-label="Selected point">
              <div class="selected-point-heading">
                <h2>{selectedPointName}</h2>
                <button
                  type="button"
                  aria-label="Close point details"
                  onClick={() => {
                    setSelectedPointName(null);
                    setPointActionError("");
                    setConfirmPointDelete(false);
                  }}
                >
                  Close
                </button>
              </div>
              {(() => {
                const point = selectedCollection.points.find(
                  (item) => item.name === selectedPointName,
                );
                return (
                  <>
                    <p>Latitude: {formatCoordinate(point.latitude)}</p>
                    <p>Longitude: {formatCoordinate(point.longitude)}</p>
                    <form class="point-rename-form" onSubmit={handleRenamePoint}>
                      <label htmlFor="point-name">Point name</label>
                      <input
                        id="point-name"
                        value={renameDraft}
                        onInput={(event) => setRenameDraft(event.currentTarget.value)}
                        disabled={isSaving}
                      />
                      <button type="submit" disabled={isSaving || renameDraft.trim() === point.name}>
                        Rename point
                      </button>
                    </form>
                    {confirmPointDelete ? (
                      <div class="point-delete-confirmation">
                        <p>Delete {point.name}? This cannot be undone.</p>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={handleDeletePoint}
                        >
                          Confirm delete {point.name}
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => setConfirmPointDelete(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => setConfirmPointDelete(true)}
                      >
                        Delete point
                      </button>
                    )}
                    {pointActionError && <p role="alert">{pointActionError}</p>}
                  </>
                );
              })()}
            </section>
          )}

          {pointFeedback?.point && (
            <div class="point-feedback" role="status" aria-live="polite">
              <strong>
                Added {pointFeedback.point.name} to {pointFeedback.collectionName}
              </strong>
              <span>Latitude: {formatCoordinate(pointFeedback.point.latitude)}</span>
              <span>Longitude: {formatCoordinate(pointFeedback.point.longitude)}</span>
              {pointFeedback.nearestPoint && (
                <span>
                  Nearest point: {pointFeedback.nearestPoint.point.name} (
                  {pointFeedback.nearestPoint.distanceMeters < 1000
                    ? `${pointFeedback.nearestPoint.distanceMeters.toFixed(1)} m`
                    : `${(pointFeedback.nearestPoint.distanceMeters / 1000).toFixed(2)} km`}
                  )
                </span>
              )}
            </div>
          )}
          {pointFeedback?.error && <p role="alert">{pointFeedback.error}</p>}
        </section>
      )}
    </section>
  );
}
