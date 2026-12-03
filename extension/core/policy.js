export function webURL(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.hostname.includes('*') ? url : null;
  } catch { return null; }
}

export function hostname(value) { return webURL(value)?.hostname ?? null; }

// Match patterns are site-wide and cannot express ports; never include subdomains.
export function hostPatterns(host) { return [`http://${host}/*`, `https://${host}/*`]; }
