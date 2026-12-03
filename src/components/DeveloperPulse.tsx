import { useCallback, useEffect, useState } from 'react';
import {
  extractGitHubUsernames,
  extractLeetCodeUsername,
  loadDeveloperPulse,
} from '../lib/developerStats';
import { safeHttpUrl } from '../lib/utils';
import type { DeveloperStatsSnapshot, SiteConfig } from '../types';

function formatShortDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

type DeveloperPulseProps = {
  links: SiteConfig['links'];
  variant?: 'public' | 'admin';
  onEditProfile?: () => void;
};

/** Renders live GitHub REST telemetry and build/cron LeetCode metrics without exposing tokens. */
export function DeveloperPulse({ links, variant = 'public', onEditProfile }: DeveloperPulseProps) {
  const [stats, setStats] = useState<DeveloperStatsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const githubHandles = extractGitHubUsernames(links);
  const leetcodeHandle = extractLeetCodeUsername(links);
  const linksSignature = `${githubHandles.join(',')}|${leetcodeHandle ?? ''}`;

  const fetchStats = useCallback(
    async (forceRefresh: boolean) => {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const next = await loadDeveloperPulse(links, { forceRefresh });
        setStats(next);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [linksSignature],
  );

  useEffect(() => {
    void fetchStats(false);
  }, [fetchStats]);

  if (!loading && !stats?.github && !stats?.leetcode && variant === 'public') {
    return null;
  }

  const github = stats?.github ?? null;
  const leetcode = stats?.leetcode ?? null;
  const sourceLabel = stats?.source === 'live' ? 'LIVE GITHUB API' : 'CACHED SNAPSHOT';

  return (
    <section
      className={`dev-pulse ${variant === 'admin' ? 'dev-pulse-admin' : 'dev-pulse-public'}`}
      aria-label="GitHub and coding telemetry"
    >
      <div className="dev-pulse-head">
        <div>
          <p className="eyebrow">
            {variant === 'admin' ? 'LIVE DEVELOPER TELEMETRY' : 'OPEN SOURCE & PROBLEM SOLVING'}
          </p>
          <h3>
            {variant === 'admin' ? 'GitHub & LeetCode activity' : 'Live engineering activity.'}
          </h3>
        </div>
        <div className="dev-pulse-controls">
          <span className="dev-pulse-status">
            <i aria-hidden="true" />
            {sourceLabel}
          </span>
          <button
            type="button"
            className="visibility-control"
            onClick={() => void fetchStats(true)}
            disabled={loading || refreshing}
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      {loading && !stats ? (
        <div className="dev-pulse-skeleton-grid" aria-busy="true">
          <div className="dev-pulse-card sk-block" style={{ minHeight: 190 }} />
          <div className="dev-pulse-card sk-block" style={{ minHeight: 190 }} />
        </div>
      ) : (
        <div className={`dev-pulse-grid${!leetcode && variant === 'public' ? ' is-single' : ''}`}>
          {github && (
            <article className="dev-pulse-card">
              <div className="dev-pulse-card-top">
                <div>
                  <span className="dev-pulse-kicker">GITHUB REST API</span>
                  <h4>
                    {github.accounts.map((acc, idx) => (
                      <span key={acc.username}>
                        {idx > 0 && ' · '}
                        <a href={safeHttpUrl(acc.profileUrl)} target="_blank" rel="noreferrer">
                          @{acc.username}
                        </a>
                      </span>
                    ))}
                  </h4>
                </div>
                <span className="dev-pulse-updated">
                  Updated {formatShortDate(stats?.generatedAt ?? '') || 'recently'}
                </span>
              </div>

              <div className="dev-pulse-kpis">
                <div>
                  <strong>{github.totalRepos}</strong>
                  <span>Public repos</span>
                </div>
                <div>
                  <strong>{github.totalStars}</strong>
                  <span>Total stars</span>
                </div>
                <div>
                  <strong>{github.totalFollowers}</strong>
                  <span>Followers</span>
                </div>
                <div>
                  <strong>{github.accounts.length}</strong>
                  <span>{github.accounts.length === 1 ? 'Account' : 'Accounts'}</span>
                </div>
              </div>

              {github.topLanguages.length > 0 && (
                <div className="dev-pulse-langs" aria-label="Most active GitHub languages">
                  <div className="dev-pulse-lang-bar" role="presentation">
                    {github.topLanguages.map((lang, idx) => (
                      <span
                        key={lang.name}
                        className={`lang-seg-${(idx % 6) + 1}`}
                        style={{ width: `${Math.max(6, lang.percent)}%` }}
                        title={`${lang.name}: ${lang.percent}%`}
                      />
                    ))}
                  </div>
                  <div className="dev-pulse-lang-legend">
                    {github.topLanguages.map((lang, idx) => (
                      <span key={lang.name}>
                        <i className={`lang-seg-${(idx % 6) + 1}`} aria-hidden="true" />
                        {lang.name} <b>{lang.percent}%</b>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {github.recentRepos.length > 0 && (
                <div className="dev-pulse-repos">
                  <span className="dev-pulse-kicker">RECENTLY PUSHED</span>
                  <div className="dev-pulse-repo-list">
                    {github.recentRepos.slice(0, variant === 'admin' ? 6 : 4).map((repo) => (
                      <a
                        key={repo.fullName}
                        className="dev-pulse-repo-item"
                        href={safeHttpUrl(repo.url)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <div>
                          <strong>{repo.name}</strong>
                          <small>{repo.language ?? 'Code'}{repo.stars > 0 ? ` · ★ ${repo.stars}` : ''}</small>
                        </div>
                        <span>{formatShortDate(repo.updatedAt)} ↗</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </article>
          )}

          {leetcode ? (
            <article className="dev-pulse-card dev-pulse-leetcode">
              <div className="dev-pulse-card-top">
                <div>
                  <span className="dev-pulse-kicker">LEETCODE DSA</span>
                  <h4>
                    <a href={safeHttpUrl(leetcode.profileUrl)} target="_blank" rel="noreferrer">
                      @{leetcode.username}
                    </a>
                  </h4>
                </div>
                {leetcode.ranking !== null && (
                  <span className="dev-pulse-rank">Rank #{leetcode.ranking.toLocaleString()}</span>
                )}
              </div>

              <div className="dev-pulse-kpis">
                <div>
                  <strong>{leetcode.totalSolved}</strong>
                  <span>Solved total</span>
                </div>
                <div>
                  <strong>{leetcode.easySolved}</strong>
                  <span>Easy</span>
                </div>
                <div>
                  <strong>{leetcode.mediumSolved}</strong>
                  <span>Medium</span>
                </div>
                <div>
                  <strong>{leetcode.hardSolved}</strong>
                  <span>Hard</span>
                </div>
              </div>

              <div className="dev-pulse-lc-bars">
                {[
                  { label: 'Easy', count: leetcode.easySolved, max: Math.max(leetcode.totalSolved, 1), tone: 'easy' },
                  { label: 'Medium', count: leetcode.mediumSolved, max: Math.max(leetcode.totalSolved, 1), tone: 'medium' },
                  { label: 'Hard', count: leetcode.hardSolved, max: Math.max(leetcode.totalSolved, 1), tone: 'hard' },
                ].map((tier) => {
                  const pct = Math.min(100, Math.round((tier.count / tier.max) * 100));
                  return (
                    <div className="dev-pulse-lc-row" key={tier.label}>
                      <span>{tier.label}</span>
                      <div className="dev-pulse-lc-track" role="presentation">
                        <span className={`is-${tier.tone}`} style={{ width: `${pct}%` }} />
                      </div>
                      <b>{tier.count}</b>
                    </div>
                  );
                })}
              </div>

              <a
                className="dev-pulse-profile-link"
                href={safeHttpUrl(leetcode.profileUrl)}
                target="_blank"
                rel="noreferrer"
              >
                View LeetCode profile <span aria-hidden="true">↗</span>
              </a>
            </article>
          ) : variant === 'admin' ? (
            <article className="dev-pulse-card dev-pulse-setup">
              <span className="dev-pulse-kicker">LEETCODE INTEGRATION</span>
              <h4>{leetcodeHandle ? `Loading @${leetcodeHandle}…` : 'Connect your LeetCode profile'}</h4>
              <p>
                {leetcodeHandle
                  ? 'LeetCode stats sync automatically via the build snapshot and GitHub Actions nightly schedule once saved in Profile.'
                  : 'Add your LeetCode URL in Profile & site settings (Public links → LeetCode) to display solved counts and global rank here and on your homepage.'}
              </p>
              {onEditProfile && (
                <button type="button" className="button button-quiet" onClick={onEditProfile}>
                  {leetcodeHandle ? 'Edit LeetCode URL' : 'Add LeetCode link'}
                </button>
              )}
            </article>
          ) : null}
        </div>
      )}
    </section>
  );
}
