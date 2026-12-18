export const collectionStrings = Object.freeze({
  heading: "Your collections",
  selectedCollectionLabel: "Selected collection",
  currentCollectionLabel: "Current collection",
  pointsCount: (count) => `${count} ${count === 1 ? "point" : "points"}`,
  actionsLabel: "Collection actions",
  renameAction: "Rename collection",
  deleteAction: "Delete collection",
  lastCollectionDeleteDescription: "At least one collection must remain.",
  newCollectionAction: "+ New collection",

  createHeading: "Start a new collection",
  nameLabel: "Collection name",
  createAction: "Create collection",
  creatingAction: "Creating…",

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
