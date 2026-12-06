import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  CatalogLoadingNotice,
  SLOW_CATALOG_DESCRIPTION,
  SLOW_CATALOG_NOTICE_MS,
  SLOW_CATALOG_TITLE,
} from '../app/components/CatalogLoadingNotice';

describe('CatalogLoadingNotice UI state', () => {
  it('waits 3 seconds before surfacing the cold-start startup notice', () => {
    expect(SLOW_CATALOG_NOTICE_MS).toBe(3_000);
  });

  it('renders normal status copy immediately before slow-startup threshold elapses', () => {
    const html = renderToStaticMarkup(createElement(CatalogLoadingNotice, {
      defaultTitle: 'Loading restaurants…',
      slow: false,
      headingLevel: 'h1',
    }));

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('<h1>Loading restaurants…</h1>');
    expect(html).toContain('Checking the selected catalog source.');
    expect(html).not.toContain(SLOW_CATALOG_TITLE);
    expect(html).not.toContain('placeholder');
  });

  it('renders truthful slow-startup notice after threshold without fake catalog fallbacks', () => {
    const html = renderToStaticMarkup(createElement(CatalogLoadingNotice, {
      defaultTitle: 'Loading restaurants…',
      defaultDescription: 'Waiting for restaurant catalog.',
      slow: true,
      headingLevel: 'h3',
      compact: true,
    }));

    expect(html).toContain('discovery-state-mini');
    expect(html).toContain(`<h3>${SLOW_CATALOG_TITLE}</h3>`);
    expect(html).toContain(SLOW_CATALOG_DESCRIPTION);
    expect(html).not.toContain('Loading restaurants…');
  });
});
