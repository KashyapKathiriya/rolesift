'use client';

export default function Error({ reset }: { reset: () => void }) {
  return (
    <div className="empty" role="alert">
      <h1>Something went wrong</h1>
      <p>The page could not be shown. Trying again usually fixes it.</p>
      <button className="button" onClick={reset}>Try again</button>
    </div>
  );
}
