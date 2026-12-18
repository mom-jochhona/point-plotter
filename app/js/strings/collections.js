export const collectionStrings = Object.freeze({
  workspaceLabel: "Collection workspace",
  selectedCollectionLabel: "Selected collection",
  addPointsPrefix: "Add points to the",
  addPointsLabel: (name) => `Add points to the ${name} collection`,
  collectionSuffix: "collection",
  pointsCount: (count) =>
    count === 1
      ? "1 point is in this collection"
      : `${count} points are in this collection`,
  actionsLabel: "Collection actions",
  createAction: "Create collection",
  renameAction: "Rename collection",
  deleteAction: "Delete collection",
  confirmDeleteAction: "Delete collection",
  deletingAction: "Deleting…",
  cancelAction: "Cancel",
  lastCollectionDeleteDescription: "At least one collection must remain.",

  nameLabel: "Collection name",
  addAction: "Add",
  addingAction: "Adding…",

  renameNameLabel: "New collection name",
  saveNameAction: "Save name",
  savingAction: "Saving…",

  nameRequired: "Enter a collection name.",
  nameAlreadyExists: "A collection with this name already exists.",
  createError: "Could not create the collection.",
  renameError: "Could not rename the collection.",
  deleteError: "Could not delete the collection.",
  deleteConfirmation: (name) =>
    `Delete "${name}" and all its points? This cannot be undone.`,
});
