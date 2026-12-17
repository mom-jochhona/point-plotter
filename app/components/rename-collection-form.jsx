import { useState } from "preact/hooks";

export function RenameCollectionForm({
  initialName,
  isSaving,
  error,
  onSubmit,
  onClearError,
  onCancel,
}) {
  const [name, setName] = useState(initialName);

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit(name);
  }

  function handleInput(event) {
    setName(event.currentTarget.value);
    if (error) onClearError();
  }

  return (
    <form class="rename-collection-form" onSubmit={handleSubmit}>
      <label for="rename-collection-name">New collection name</label>
      <input
        id="rename-collection-name"
        name="name"
        type="text"
        value={name}
        required
        autoComplete="off"
        onInput={handleInput}
      />
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={isSaving}>
        {isSaving ? "Saving…" : "Save name"}
      </button>
      <button type="button" disabled={isSaving} onClick={onCancel}>Cancel</button>
    </form>
  );
}
