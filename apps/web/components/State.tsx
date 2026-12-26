export function State({ loading, slow, error, retry }: { loading: boolean; slow: boolean; error?: string | undefined; retry?: () => void }) {
  if (error) return <p className="state error" role="alert">{error} {retry && <button className="quiet" onClick={retry}>Try again</button>}</p>;
  if (!loading) return null;
  return (
    <p className="state" role="status">
      {slow ? 'Still loading. The API sleeps when nobody is using it, so the first request can take about a minute.' : 'Loading'}
    </p>
  );
}

export function Pager({ page, total, size, go }: { page: number; total: number; size: number; go: (page: number) => void }) {
  const pages = Math.ceil(total / size);
  if (pages <= 1) return null;
  return (
    <nav className="pager" aria-label="Pages">
      <button className="quiet" disabled={page <= 1} onClick={() => go(page - 1)}>Previous</button>
      <span>{page} of {pages}</span>
      <button className="quiet" disabled={page >= pages} onClick={() => go(page + 1)}>Next</button>
    </nav>
  );
}
