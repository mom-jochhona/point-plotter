export function NoCollection({ onCreateCollection }) {
  return (
    <section class="no-collection" aria-labelledby="welcome-title">
      <h2 id="welcome-title">Start mapping the points</h2>
      <p>
        Create a collection to start recording GPS locations and organising your field points.
      </p>
      <button type="button" onClick={onCreateCollection}>
        + Create your first collection
      </button>
    </section>
  );
}
