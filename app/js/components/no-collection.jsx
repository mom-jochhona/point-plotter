import { collectionStrings } from "../strings/strings.js";

export function NoCollection({ onCreateCollection }) {
  return (
    <section class="no-collection" aria-labelledby="welcome-title">
      <h2 id="welcome-title">{collectionStrings.welcomeHeading}</h2>
      <p>{collectionStrings.welcomeDescription}</p>
      <button type="button" onClick={onCreateCollection}>
        {collectionStrings.createFirstCollectionAction}
      </button>
    </section>
  );
}
