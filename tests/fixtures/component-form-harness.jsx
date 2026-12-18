import { render } from "preact";
import { useState } from "preact/hooks";
import { CreateCollectionForm } from "../../app/js/components/create-collection-form.jsx";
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

  const component =
    params.get("form") === "rename" ? (
      <RenameCollectionForm initialName="Existing Plantation" {...callbacks} />
    ) : (
      <CreateCollectionForm {...callbacks} />
    );

  return (
    <div>
      {component}
      <output data-testid="callback-result">{result}</output>
    </div>
  );
}

render(<FormHarness />, document.getElementById("test-root"));
