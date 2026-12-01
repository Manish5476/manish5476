import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useThemeMode } from '../lib/useThemeMode';

export function NotFoundPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const canGoBack = window.history.length > 1;
  useThemeMode(undefined);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Page not found';
    return () => { document.title = previousTitle; };
  }, []);

  return <main className="not-found" id="main">
    <p className="eyebrow">404 / NOT FOUND</p>
    <h1>Looks like a wrong turn.</h1>
    <p className="not-found-copy">We couldn't find <code>{pathname}</code>. It may have moved, or the link may have a typo.</p>
    <div className="not-found-actions">
      <Link className="button button-primary" to="/">Back to the studio</Link>
      {canGoBack && <button type="button" className="button button-quiet" onClick={() => navigate(-1)}>Go back</button>}
    </div>
    <nav className="not-found-links" aria-label="Popular pages">
      <Link to="/work">All projects <span aria-hidden="true">↗</span></Link>
      <Link to="/blog">Writing <span aria-hidden="true">↗</span></Link>
    </nav>
  </main>;
}
