import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return <main className="not-found"><p className="eyebrow">404 / NOT FOUND</p><h1>Looks like a wrong turn.</h1><Link className="button button-primary" to="/">Back to the studio</Link></main>;
}
