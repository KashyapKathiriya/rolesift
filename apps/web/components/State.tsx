export function State({ loading, slow, error, retry }: { loading: boolean; slow: boolean; error?: string | undefined; retry?: () => void }) {
  if (error) {
    return (
      <div className="empty" role="alert">
        <h2>That did not load</h2>
        <p>{error}</p>
        {retry && <button className="button" onClick={retry}>Try again</button>}
      </div>
    );
  }
  if (!loading) return null;
  return (
    <div role="status">
      {slow && <p className="notice">Still loading. The API sleeps when nobody is using it, so the first request can take about a minute.</p>}
      <span className="sr">Loading</span>
      <ul className="jobs skeleton" aria-hidden="true">{[0, 1, 2, 3].map((i) => <li key={i} className="job"><i /><div><i /><i /><i /></div></li>)}</ul>
    </div>
  );
}

export function Pager({ page, total, size, go }: { page: number; total: number; size: number; go: (page: number) => void }) {
  const pages = Math.ceil(total / size);
  if (pages <= 1) return null;
  const move = (p: number) => { go(p); window.scrollTo({ top: 0 }); };
  return (
    <nav className="pager" aria-label="Pages">
      <button className="button ghost" disabled={page <= 1} onClick={() => move(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="button ghost" disabled={page >= pages} onClick={() => move(page + 1)}>Next</button>
    </nav>
  );
}
