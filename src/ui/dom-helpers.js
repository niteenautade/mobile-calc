import { formatIndianInput, sanitizeDecimalInput } from '../engine/math-engine.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderSubViewHeader({ title, backAction, rightHtml = '' }) {
  return `
    <div class="subview-header">
      <div class="subview-left">
        <button class="icon-btn" data-action="${escapeHtml(backAction)}" aria-label="Back">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
        </button>
        <span class="subview-title">${escapeHtml(title)}</span>
      </div>
      <div>${rightHtml}</div>
    </div>
  `;
}

function getSafeStorage(override) {
  if (override) return override;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadPinnedIds(storageKey, storage) {
  const store = getSafeStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function togglePinnedId(storageKey, id, storage) {
  const current = loadPinnedIds(storageKey, storage);
  const exists = current.includes(id);
  const next = exists ? current.filter((x) => x !== id) : [...current, id];
  const store = getSafeStorage(storage);
  if (store) {
    try {
      store.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function partitionPinnedTiles(tiles, pinnedIds) {
  const pinOrder = new Map(pinnedIds.map((id, idx) => [id, idx]));
  const pinned = tiles
    .filter((t) => pinOrder.has(t.id))
    .sort((a, b) => pinOrder.get(a.id) - pinOrder.get(b.id));
  const unpinned = tiles.filter((t) => !pinOrder.has(t.id));
  return { pinned, unpinned };
}

const STAR_OUTLINE =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
const STAR_FILLED =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';

export function renderTileGrid({ tiles, pinnedIds, openAttr, icons, unpinnedTitle, sections = null }) {
  const { pinned, unpinned } = partitionPinnedTiles(tiles, pinnedIds);

  const renderCard = (t, isPinned) => `
    <div class="tile-card">
      <button class="tile-btn ${t.featured ? 'featured' : ''}" ${openAttr}="${escapeHtml(t.id)}">
        ${t.badge ? `<span class="tile-badge">${escapeHtml(t.badge)}</span>` : ''}
        <div class="tile-icon">${icons[t.icon]}</div>
        <span class="tile-name">${escapeHtml(t.name)}</span>
      </button>
      <button
        type="button"
        class="tile-pin-btn ${isPinned ? 'pinned' : ''}"
        data-pin-id="${escapeHtml(t.id)}"
        title="${isPinned ? 'Unpin' : 'Pin to top'}"
        aria-label="${isPinned ? `Unpin ${escapeHtml(t.name)}` : `Pin ${escapeHtml(t.name)}`}"
        aria-pressed="${isPinned ? 'true' : 'false'}"
      >${isPinned ? STAR_FILLED : STAR_OUTLINE}</button>
    </div>
  `;

  let html = '';
  if (pinned.length > 0) {
    html += `
      <div class="section-label">Pinned</div>
      <div class="converter-grid">${pinned.map((t) => renderCard(t, true)).join('')}</div>
    `;
  }
  if (sections && sections.length > 0) {
    for (const sec of sections) {
      const group = unpinned.filter((t) => (t.category || 'general') === sec.key);
      if (group.length > 0) {
        html += `
          <div class="section-label">${escapeHtml(sec.title)}</div>
          <div class="converter-grid">${group.map((t) => renderCard(t, false)).join('')}</div>
        `;
      }
    }
  } else if (unpinned.length > 0) {
    html += `
      <div class="section-label">${escapeHtml(pinned.length > 0 ? `More ${unpinnedTitle}` : unpinnedTitle)}</div>
      <div class="converter-grid">${unpinned.map((t) => renderCard(t, false)).join('')}</div>
    `;
  }
  return `<div class="scroll-view">${html}</div>`;
}

export function applyIndianAmountFormatting(el, allowNegative = false) {
  const raw = el.value;
  const start = el.selectionStart ?? raw.length;
  let nonCommaBefore = 0;
  for (let i = 0; i < start; i++) {
    if (raw[i] !== ',') nonCommaBefore++;
  }

  const clean = sanitizeDecimalInput(raw, allowNegative);
  const formatted = formatIndianInput(clean, allowNegative);
  if (el.value !== formatted) {
    el.value = formatted;
    let pos = 0;
    let seen = 0;
    while (pos < formatted.length && seen < nonCommaBefore) {
      if (formatted[pos] !== ',') seen++;
      pos++;
    }
    try {
      el.setSelectionRange(pos, pos);
    } catch {
      // Ignore if input is not focused/selectable
    }
  }
  return clean;
}
