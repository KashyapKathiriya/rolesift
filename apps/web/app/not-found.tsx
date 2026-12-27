import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="empty">
      <h1>That page is not here</h1>
      <p>The address may be mistyped, or the posting has been removed.</p>
      <Link href="/" className="button">Browse jobs</Link>
    </div>
  );
}
