import { useState } from "preact/hooks";
import { createCollection } from "../lib/collection.js";
import { collectionStrings } from "../strings/strings.js";
import { CreateCollectionForm } from "./create-collection-form.jsx";
import { RenameCollectionForm } from "./rename-collection-form.jsx";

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
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isActionsOpen, setIsActionsOpen] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);

  const selectedCollection =
    collections.find(({ id }) => id === selectedCollectionId) ??
    collections[0] ??
    null;

  function resetActionForms() {
    setIsRenaming(false);
    setError("");
    setIsActionsOpen(false);
  }

  async function refreshCollections(nextSelectedId) {
    const updatedCollections = await storage.getCollections();
    onCollectionsChange(updatedCollections);
    if (updatedCollections.length > 0) {
      const nextSelection =
        updatedCollections.find(({ id }) => id === nextSelectedId) ??
        updatedCollections[0];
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
      const createdCollection = updatedCollections.find(
        (collection) =>
          collection.name.trim().toLocaleLowerCase() ===
          name.trim().toLocaleLowerCase(),
      );
      onCollectionsChange(updatedCollections);
      if (createdCollection) onSelectCollection(createdCollection.id);
      setIsCreating(false);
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
      resetActionForms();
    } catch (saveError) {
      setError(saveError.message || collectionStrings.renameError);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!selectedCollection || collections.length <= 1) return;
    const confirmed = window.confirm(
      collectionStrings.deleteConfirmation(selectedCollection.name),
    );
    if (!confirmed) return;

    setIsSaving(true);
    setError("");
    try {
      await storage.deleteCollection(selectedCollection.id);
      await refreshCollections(null);
      resetActionForms();
    } catch (deleteError) {
      setError(deleteError.message || collectionStrings.deleteError);
    } finally {
      setIsSaving(false);
    }
  }

  function cancelCreate() {
    setIsCreating(false);
    setError("");
  }

  return (
    <section class="collections" aria-label={collectionStrings.workspaceLabel}>
      {selectedCollection && (
        <section
          class="selected-collection"
          aria-label={collectionStrings.selectedCollectionLabel}
        >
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

            <div class="collection-controls">
              <button
                type="button"
                class="collection-actions-trigger"
                aria-label={collectionStrings.actionsLabel}
                aria-expanded={isActionsOpen}
                disabled={isSaving || isCreating || isRenaming}
                onClick={() => setIsActionsOpen((open) => !open)}
              >
                ⋯
              </button>

              {!isCreating && (
                <button
                  type="button"
                  class="new-collection-trigger"
                  aria-label={collectionStrings.newCollectionAction}
                  onClick={() => {
                    setError("");
                    setIsRenaming(false);
                    setIsActionsOpen(false);
                    setIsCreating(true);
                  }}
                >
                  +
                </button>
              )}
            </div>
          </div>

          {isActionsOpen && (
            <div class="collection-actions">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setError("");
                  setIsCreating(false);
                  setIsActionsOpen(false);
                  setIsRenaming(true);
                }}
              >
                {collectionStrings.renameAction}
              </button>
              <button
                type="button"
                disabled={isSaving || collections.length <= 1}
                title={
                  collections.length <= 1
                    ? collectionStrings.lastCollectionDeleteDescription
                    : undefined
                }
                onClick={handleDelete}
              >
                {collectionStrings.deleteAction}
              </button>
            </div>
          )}

          {isCreating && (
            <CreateCollectionForm
              isSaving={isSaving}
              error={error}
              onSubmit={handleCreate}
              onClearError={() => setError("")}
              onCancel={cancelCreate}
            />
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

          {error && !isRenaming && !isCreating && <p role="alert">{error}</p>}

          <p class="collection-points-count">
            {collectionStrings.pointsCount(selectedCollection.points.length)}
          </p>
        </section>
      )}

    </section>
  );
}
