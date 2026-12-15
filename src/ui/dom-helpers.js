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
