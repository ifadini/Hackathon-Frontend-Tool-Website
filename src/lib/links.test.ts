import { describe, expect, it } from 'vitest';
import { domainOf, faviconUrl, validateUrl } from './links';

describe('validateUrl', () => {
  it('accepts full and bare URLs', () => {
    expect(validateUrl('https://stripe.com/payments')).toEqual({ ok: true, url: 'https://stripe.com/payments' });
    expect(validateUrl('example.com')).toEqual({ ok: true, url: 'https://example.com/' });
    expect(validateUrl('  www.linear.app/features ')).toEqual({ ok: true, url: 'https://www.linear.app/features' });
    expect(validateUrl('http://localhost:5173')).toMatchObject({ ok: true });
    expect(validateUrl('HTTP://EXAMPLE.ORG')).toMatchObject({ ok: true });
  });
  it('rejects garbage and dangerous schemes', () => {
    for (const bad of ['', '   ', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,hi', 'ftp://x.com', 'not a url', 'hello', 'http://', 'https://-bad-.com', 'foo..com']) {
      const r = validateUrl(bad);
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(r.error.length).toBeGreaterThan(0);
    }
  });
});

describe('domainOf / faviconUrl', () => {
  it('extracts the domain without www', () => {
    expect(domainOf('https://www.example.com/a?b=c')).toBe('example.com');
    expect(domainOf('sub.example.co.uk')).toBe('sub.example.co.uk');
    expect(domainOf('::::')).toBe('');
  });
  it('builds a google favicon URL', () => {
    expect(faviconUrl('https://www.stripe.com/x')).toBe('https://www.google.com/s2/favicons?domain=stripe.com&sz=32');
  });
});

describe('validateUrl host:port without scheme', () => {
  it('treats host:port as a host, not a scheme', () => {
    expect(validateUrl('localhost:3000')).toEqual({ ok: true, url: 'https://localhost:3000/' });
    expect(validateUrl('example.com:8080/x')).toEqual({ ok: true, url: 'https://example.com:8080/x' });
    expect(validateUrl('javascript:1').ok).toBe(false);
    expect(validateUrl('mailto:a@b.com').ok).toBe(false);
  });
});
