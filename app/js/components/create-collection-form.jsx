import { useState } from "preact/hooks";
import { collectionStrings, commonStrings } from "../strings/strings.js";

export function CreateCollectionForm({
  collectionsCount,
  isSaving,
  error,
  onSubmit,
  onClearError,
  onCancel,
}) {
  const [name, setName] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit(name);
  }

  function handleInput(event) {
    setName(event.currentTarget.value);
    if (error) onClearError();
  }

  return (
    <form class="create-collection-form" onSubmit={handleSubmit}>
      <h3>{collectionStrings.createHeading(collectionsCount > 0)}</h3>
      <label for="collection-name">{collectionStrings.nameLabel}</label>
      <input
        id="collection-name"
        name="name"
        type="text"
        value={name}
        required
        autoComplete="off"
        onInput={handleInput}
      />
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={isSaving}>
        {isSaving
          ? collectionStrings.creatingAction
          : collectionStrings.createAction}
      </button>
      {onCancel && (
        <button type="button" disabled={isSaving} onClick={onCancel}>
          {commonStrings.cancel}
        </button>
      )}
    </form>
  );
}
