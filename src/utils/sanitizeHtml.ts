const ALLOWED_TAGS = new Set([
  'P',
  'BR',
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'H1',
  'H2',
  'H3',
  'BLOCKQUOTE',
  'UL',
  'OL',
  'LI',
  'DIV',
  'SPAN',
]);

const SAFE_BG_COLOR_PATTERN =
  /^(#f1e6fa|#e7ddf8|#f4effb|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i;

/**
 * Sanitizes rich-text HTML from the Writing Studio editor or imported JSON backups
 * using a strict DOMParser allowlist. Neutralizes scripts, inline event handlers,
 * unsafe tags (iframe, svg, object, img, a, style, etc.), and unexpected styles.
 */
export function sanitizeRichHtml(input: string): string {
  if (!input || typeof input !== 'string') return '';

  // Non-browser fallback (e.g., SSR/tests): strip all tags safely
  if (typeof DOMParser === 'undefined') {
    return input.replace(/<[^>]*>/g, '');
  }

  const doc = new DOMParser().parseFromString(input, 'text/html');

  const sanitizeNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent ?? '');
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const el = node as Element;
    const tag = el.tagName.toUpperCase();

    // Completely drop active or non-content container elements and their children
    if (
      tag === 'SCRIPT' ||
      tag === 'STYLE' ||
      tag === 'IFRAME' ||
      tag === 'OBJECT' ||
      tag === 'EMBED' ||
      tag === 'NOSCRIPT' ||
      tag === 'SVG' ||
      tag === 'MATH' ||
      tag === 'TEMPLATE'
    ) {
      return null;
    }

    // For disallowed formatting/unknown wrappers, unwrap and keep sanitized text children
    if (!ALLOWED_TAGS.has(tag)) {
      const frag = document.createDocumentFragment();
      Array.from(el.childNodes).forEach((child) => {
        const cleanChild = sanitizeNode(child);
        if (cleanChild) frag.appendChild(cleanChild);
      });
      return frag;
    }

    const cleanEl = document.createElement(tag.toLowerCase());

    // Only permit a safe highlight background color on <span>
    if (tag === 'SPAN') {
      const rawBg = (el as HTMLElement).style?.backgroundColor?.trim() ?? '';
      if (rawBg && SAFE_BG_COLOR_PATTERN.test(rawBg)) {
        cleanEl.style.backgroundColor = rawBg;
      }
    }

    Array.from(el.childNodes).forEach((child) => {
      const cleanChild = sanitizeNode(child);
      if (cleanChild) cleanEl.appendChild(cleanChild);
    });

    return cleanEl;
  };

  const container = document.createElement('div');
  Array.from(doc.body.childNodes).forEach((child) => {
    const cleanChild = sanitizeNode(child);
    if (cleanChild) container.appendChild(cleanChild);
  });

  return container.innerHTML;
}
