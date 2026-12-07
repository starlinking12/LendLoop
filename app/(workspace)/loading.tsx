export default function WorkspaceLoading() {
  return (
    <div className="route-loading" role="status" aria-label="Loading…">
      <span className="visually-hidden">Loading…</span>
      <span className="skeleton route-loading__title" aria-hidden="true" />
      <div className="route-loading__grid" aria-hidden="true">
        <span className="skeleton route-loading__panel" />
        <span className="skeleton route-loading__panel" />
      </div>
    </div>
  );
}
