import { useState } from "preact/hooks";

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
      <h3>{collectionsCount ? "Start a new collection" : "Create your first collection"}</h3>
      <label for="collection-name">Collection name</label>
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
        {isSaving ? "Creating…" : "Create collection"}
      </button>
      {onCancel && (
        <button type="button" disabled={isSaving} onClick={onCancel}>Cancel</button>
      )}
    </form>
  );
}
