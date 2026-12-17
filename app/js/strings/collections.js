export const collectionStrings = Object.freeze({
  welcomeHeading: "Start mapping the points",
  welcomeDescription:
    "Create a collection to start recording GPS locations and organising your field points.",
  createFirstCollectionAction: "+ Create your first collection",

  heading: "Your collections",
  selectedCollectionLabel: "Selected collection",
  currentCollectionLabel: "Current collection",
  pointsCount: (count) => `${count} ${count === 1 ? "point" : "points"}`,
  actionsLabel: "Collection actions",
  renameAction: "Rename collection",
  deleteAction: "Delete collection",
  newCollectionAction: "+ New collection",

  createHeading: (hasCollections) =>
    hasCollections ? "Start a new collection" : "Create your first collection",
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
