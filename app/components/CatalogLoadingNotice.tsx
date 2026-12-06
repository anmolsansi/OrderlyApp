'use client';

import { useEffect, useState } from 'react';

export const SLOW_CATALOG_NOTICE_MS = 3_000;
export const SLOW_CATALOG_TITLE = 'Waking catalog service…';
export const SLOW_CATALOG_DESCRIPTION = 'Initial backend startup can take up to 30 seconds after idle sleep. No placeholder catalog is loaded.';

export function useSlowCatalogNotice(
  loading: boolean,
  attempt: number | string = 0,
  delayMs = SLOW_CATALOG_NOTICE_MS,
): boolean {
  const [slowAttempt, setSlowAttempt] = useState<number | string>();

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => {
      setSlowAttempt(attempt);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [attempt, delayMs, loading]);

  return loading && slowAttempt === attempt;
}

interface CatalogLoadingNoticeProps {
  defaultTitle: string;
  defaultDescription?: string;
  slow: boolean;
  headingLevel?: 'h1' | 'h3';
  compact?: boolean;
}

export function CatalogLoadingNotice({
  defaultTitle,
  defaultDescription = 'Checking the selected catalog source.',
  slow,
  headingLevel = 'h3',
  compact = false,
}: CatalogLoadingNoticeProps) {
  const Heading = headingLevel;
  const className = compact
    ? 'card discovery-state-card discovery-state-mini'
    : 'card discovery-state-card';

  return (
    <section className={className} role="status" aria-live="polite">
      <div>
        <Heading>{slow ? SLOW_CATALOG_TITLE : defaultTitle}</Heading>
        <p>{slow ? SLOW_CATALOG_DESCRIPTION : defaultDescription}</p>
      </div>
    </section>
  );
}
