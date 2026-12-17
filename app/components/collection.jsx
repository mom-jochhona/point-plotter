import { useState } from "preact/hooks";
import { createCollection } from "../../lib/collection.js";
import { CreateCollectionForm } from "./create-collection-form.jsx";
import { RenameCollectionForm } from "./rename-collection-form.jsx";

export function validateCollectionName(name, collections, collectionIdToIgnore = null) {
  if (typeof name !== "string" || name.trim() === "") return "Enter a collection name.";

  const normalizedName = name.trim().toLocaleLowerCase();
  if (collections.some((collection) =>
    collection.id !== collectionIdToIgnore &&
    collection.name.trim().toLocaleLowerCase() === normalizedName
  )) return "A collection with this name already exists.";

  return null;
}

export function Collections({
  collections = [],
  storage,
  selectedCollectionId,
  onCollectionsChange,
  onSelectCollection,
  showCreateForm = false,
  onCancelCreate,
}) {
  const [isCreating, setIsCreating] = useState(showCreateForm);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isActionsOpen, setIsActionsOpen] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);

  const selectedCollection =
    collections.find(({ id }) => id === selectedCollectionId) ?? collections[0] ?? null;

  function resetActionForms() {
    setIsRenaming(false);
    setError("");
    setIsActionsOpen(false);
  }

  async function refreshCollections(nextSelectedId) {
    const updatedCollections = await storage.getCollections();
    onCollectionsChange(updatedCollections);
    if (updatedCollections.length > 0) {
      const nextSelection = updatedCollections.find(({ id }) => id === nextSelectedId)
        ?? updatedCollections[0];
      onSelectCollection(nextSelection.id);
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
      const createdCollection = updatedCollections.find((collection) =>
        collection.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase()
      );
      onCollectionsChange(updatedCollections);
      if (createdCollection) onSelectCollection(createdCollection.id);
      setIsCreating(false);
    } catch (saveError) {
      setError(saveError.message || "Could not create the collection.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRename(name) {
    if (!selectedCollection) return;
    const validationError = validateCollectionName(name, collections, selectedCollection.id);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      await storage.saveCollection({ ...selectedCollection, name: name.trim() });
      await refreshCollections(selectedCollection.id);
      resetActionForms();
    } catch (saveError) {
      setError(saveError.message || "Could not rename the collection.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!selectedCollection) return;
    const confirmed = window.confirm(
      `Delete "${selectedCollection.name}" and all its points? This cannot be undone.`
    );
    if (!confirmed) return;

    setIsSaving(true);
    setError("");
    try {
      await storage.deleteCollection(selectedCollection.id);
      await refreshCollections(null);
      resetActionForms();
    } catch (deleteError) {
      setError(deleteError.message || "Could not delete the collection.");
    } finally {
      setIsSaving(false);
    }
  }

  function cancelCreate() {
    setIsCreating(false);
    setError("");
    if (onCancelCreate) onCancelCreate();
  }

  return (
    <section class="collections" aria-labelledby="collections-title">
      <h2 id="collections-title">Your collections</h2>

      {selectedCollection && (
        <section class="selected-collection" aria-label="Selected collection">
          {collections.length > 1 ? (
            <label for="collection-select">
              Current collection
              <select
                id="collection-select"
                value={selectedCollection.id}
                onChange={(event) => onSelectCollection(Number(event.currentTarget.value))}
              >
                {collections.map((collection) => (
                  <option value={collection.id} key={collection.id}>{collection.name}</option>
                ))}
              </select>
            </label>
          ) : <p>{selectedCollection.name}</p>}

          <p>{selectedCollection.points.length} points</p>
          <button
            type="button"
            class="collection-actions-trigger"
            aria-label="Collection actions"
            aria-expanded={isActionsOpen}
            onClick={() => setIsActionsOpen((open) => !open)}
          >⋯</button>

          {isActionsOpen && (
            <div class="collection-actions">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setError("");
                  setIsRenaming(true);
                  setIsActionsOpen(false);
                }}
              >Rename collection</button>
              <button type="button" disabled={isSaving} onClick={handleDelete}>
                Delete collection
              </button>
            </div>
          )}

          {isRenaming && (
            <RenameCollectionForm
              key={selectedCollection.id}
              initialName={selectedCollection.name}
              isSaving={isSaving}
              error={error}
              onSubmit={handleRename}
              onClearError={() => setError("")}
              onCancel={resetActionForms}
            />
          )}
        </section>
      )}

      {error && !isRenaming && !isCreating && <p role="alert">{error}</p>}

      {isCreating ? (
        <CreateCollectionForm
          collectionsCount={collections.length}
          isSaving={isSaving}
          error={error}
          onSubmit={handleCreate}
          onClearError={() => setError("")}
          onCancel={collections.length > 0 || onCancelCreate ? cancelCreate : null}
        />
      ) : (
        <button
          type="button"
          class="new-collection-trigger"
          onClick={() => {
            setError("");
            setIsCreating(true);
          }}
        >+ New collection</button>
      )}
    </section>
  );
}
