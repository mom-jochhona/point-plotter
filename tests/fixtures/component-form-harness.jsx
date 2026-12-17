import { render } from "preact";
import { useState } from "preact/hooks";
import { CreateCollectionForm } from "../../app/js/components/create-collection-form.jsx";
import { NoCollection } from "../../app/js/components/no-collection.jsx";
import { RenameCollectionForm } from "../../app/js/components/rename-collection-form.jsx";

function FormHarness() {
  const params = new URLSearchParams(window.location.search);
  const [error, setError] = useState(
    "A collection with this name already exists.",
  );
  const [result, setResult] = useState("");
  const callbacks = {
    isSaving: params.get("saving") === "true",
    error,
    onSubmit: (name) => setResult(`submitted:${name}`),
    onClearError: () => setError(""),
    onCancel: () => setResult("cancelled"),
  };

  let component;
  if (params.get("form") === "rename") {
    component = (
      <RenameCollectionForm initialName="Existing Plantation" {...callbacks} />
    );
  } else if (params.get("form") === "create") {
    component = (
      <CreateCollectionForm
        collectionsCount={params.get("first") === "true" ? 0 : 1}
        {...callbacks}
      />
    );
  } else {
    component = (
      <NoCollection onCreateCollection={() => setResult("create-collection")} />
    );
  }

  return (
    <div>
      {component}
      <output data-testid="callback-result">{result}</output>
    </div>
  );
}

render(<FormHarness />, document.getElementById("test-root"));
