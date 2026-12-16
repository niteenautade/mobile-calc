/**
 * Main Application Shell: Tab Navigation, HyperOS Themes (Auto/Light/Dark),
 * Floating/Compact Toggle, History Drawer, Toast, and Service Worker registration.
 */

import { CURRENCIES, loadDefaultCurrency, saveDefaultCurrency } from './converters/currency.js';
import { createCalculatorView } from './ui/calculator-view.js';
import { createConverterView } from './ui/converter-view.js';
import { escapeHtml } from './ui/dom-helpers.js';
import { createFinanceView } from './ui/finance-view.js';

const THEME_STORAGE_KEY = 'miui_calc_theme_v1';
const HAPTIC_STORAGE_KEY = 'miui_calc_haptic_v1';
const HISTORY_STORAGE_KEY = 'miui_calc_history_v1';
const THEMES = ['auto', 'light', 'dark'];

function loadHaptic() {
  try {
    const val = localStorage.getItem(HAPTIC_STORAGE_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

function loadTheme() {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    return THEMES.includes(val) ? val : 'auto';
  } catch {
    return 'auto';
  }
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(list) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // Ignore storage quota errors
  }
}

function initApp() {
  const appShell = document.getElementById('appShell');
  const floatingToggleBtn = document.getElementById('floatingToggleBtn');
  const historyBtn = document.getElementById('historyBtn');
  const historyDrawer = document.getElementById('historyDrawer');
  const historyList = document.getElementById('historyList');
  const closeHistoryBtn = document.getElementById('closeHistoryBtn');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  const settingsBtn = document.getElementById('settingsBtn');
  const settingsDrawer = document.getElementById('settingsDrawer');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  const defaultCurrencySelect = document.getElementById('defaultCurrencySelect');
  const clearCacheRefreshBtn = document.getElementById('clearCacheRefreshBtn');
  const toastEl = document.getElementById('toast');

  let currentTab = 'calculator';
  const initialTheme = loadTheme();
  let hapticEnabled = loadHaptic();
  let history = loadHistory();
  let toastTimer = null;

  function triggerHaptic(ms = 10) {
    if (!hapticEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(ms);
      } catch {
        // Ignore if blocked by browser
      }
    }
  }

  function applyHaptic(enabled) {
    hapticEnabled = Boolean(enabled);
    document.querySelectorAll('[data-set-haptic]').forEach((chip) => {
      chip.classList.toggle('active', (chip.dataset.setHaptic === 'true') === hapticEnabled);
    });
    try {
      localStorage.setItem(HAPTIC_STORAGE_KEY, String(hapticEnabled));
    } catch {
      // Ignore
    }
  }

  function applyTheme(mode) {
    document.documentElement.setAttribute('data-theme', mode);
    document.querySelectorAll('[data-set-theme]').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.setTheme === mode);
    });
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore
    }
  }

  function showToast(msg) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function renderHistoryDrawer() {
    if (history.length === 0) {
      historyList.innerHTML = '<div class="empty-state">No calculations yet</div>';
      return;
    }
    historyList.innerHTML = history
      .map(
        (h) => `
        <div class="history-row" data-hist-val="${escapeHtml(h.result)}">
          <div class="history-expr">${escapeHtml(h.expr)}</div>
          <div class="history-res">= ${escapeHtml(h.result)}</div>
        </div>
      `
      )
      .join('');
  }

  function openHistory() {
    renderHistoryDrawer();
    historyDrawer.classList.add('open');
    historyDrawer.setAttribute('aria-hidden', 'false');
  }

  function closeHistory() {
    historyDrawer.classList.remove('open');
    historyDrawer.setAttribute('aria-hidden', 'true');
  }

  function openSettings() {
    settingsDrawer.classList.add('open');
    settingsDrawer.setAttribute('aria-hidden', 'false');
  }

  function closeSettings() {
    settingsDrawer.classList.remove('open');
    settingsDrawer.setAttribute('aria-hidden', 'true');
  }

  async function clearUiCacheAndRefresh() {
    clearCacheRefreshBtn.disabled = true;
    clearCacheRefreshBtn.textContent = 'Refreshing...';
    try {
      const swRes = await fetch(`./sw.js?_cb=${Date.now()}`, { cache: 'reload' });
      if (!swRes.ok) throw new Error('Network check failed');
      const swText = await swRes.text();
      const assets = new Set(['./', './index.html']);
      for (const m of swText.matchAll(/'(\.\/[^']*)'/g)) {
        assets.add(m[1]);
      }

      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }

      await Promise.allSettled([...assets].map((asset) => fetch(asset, { cache: 'reload' })));

      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('_cb', String(Date.now()));
      window.location.replace(nextUrl.toString());
    } catch {
      clearCacheRefreshBtn.disabled = false;
      clearCacheRefreshBtn.textContent = 'Clear UI Cache & Refresh';
      showToast('Offline — connect to internet to update');
    }
  }

  const calcView = createCalculatorView(document.getElementById('panel-calculator'), {
    getHistory: () => history,
    addHistory: (entry) => {
      history = [entry, ...history].slice(0, 100);
      saveHistory(history);
    },
    showToast,
    onOpenHistory: openHistory,
  });

  const converterView = createConverterView(document.getElementById('panel-converter'), { showToast });
  const financeView = createFinanceView(document.getElementById('panel-finance'));

  const TABS = ['calculator', 'converter', 'finance'];
  const tabTrack = document.getElementById('tabTrack');

  function setTrackPosition(tabIdx, offsetPx = 0) {
    const basePct = -tabIdx * (100 / TABS.length);
    tabTrack.style.transform = offsetPx
      ? `translate3d(calc(${basePct}% + ${offsetPx}px), 0, 0)`
      : `translate3d(${basePct}%, 0, 0)`;
  }

  function switchTab(nextTab) {
    if (!nextTab || !TABS.includes(nextTab)) return;
    tabTrack.classList.remove('dragging');
    const targetIdx = TABS.indexOf(nextTab);
    setTrackPosition(targetIdx, 0);

    if (nextTab === currentTab) return;
    currentTab = nextTab;

    document.querySelectorAll('.tab-btn').forEach((b) => {
      const active = b.dataset.tab === currentTab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `panel-${currentTab}`);
    });
    historyBtn.style.visibility = currentTab === 'calculator' ? 'visible' : 'hidden';
  }

  // Tab switching via top nav
  document.querySelector('.tab-nav').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (btn) switchTab(btn.dataset.tab);
  });

  // Smooth finger-following swipe left/right across content to switch tabs
  const mainContent = document.querySelector('.main-content');
  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartTime = 0;
  let swipeTracking = false;
  let swipeAxis = null; // 'x' | 'y' | null
  let lastDx = 0;

  mainContent.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1 || historyDrawer.classList.contains('open') || settingsDrawer.classList.contains('open')) {
        swipeTracking = false;
        return;
      }
      if (e.target.closest('input, textarea, select, #swpChartSvg')) {
        swipeTracking = false;
        return;
      }
      const tableWrap = e.target.closest('.report-table-wrap');
      if (tableWrap && tableWrap.scrollWidth > tableWrap.clientWidth) {
        swipeTracking = false;
        return;
      }
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchStartTime = Date.now();
      swipeTracking = true;
      swipeAxis = null;
      lastDx = 0;
    },
    { passive: true }
  );

  mainContent.addEventListener(
    'touchmove',
    (e) => {
      if (!swipeTracking || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = e.touches[0].clientY - touchStartY;

      if (swipeAxis === null) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          swipeAxis = 'x';
          tabTrack.classList.add('dragging');
        } else {
          swipeAxis = 'y';
          swipeTracking = false;
          return;
        }
      }

      if (swipeAxis === 'x') {
        const idx = TABS.indexOf(currentTab);
        const atEdge = (idx === 0 && dx > 0) || (idx === TABS.length - 1 && dx < 0);
        const dampedDx = atEdge ? dx * 0.28 : dx;
        lastDx = dampedDx;
        setTrackPosition(idx, dampedDx);
      }
    },
    { passive: true }
  );

  function finishSwipe() {
    if (!swipeTracking && swipeAxis !== 'x') return;
    const wasHorizontal = swipeAxis === 'x';
    swipeTracking = false;
    swipeAxis = null;
    if (!wasHorizontal) return;

    tabTrack.classList.remove('dragging');
    const idx = TABS.indexOf(currentTab);
    const dt = Date.now() - touchStartTime;
    const width = mainContent.clientWidth || 360;
    const isFlick = dt < 380 && Math.abs(lastDx) >= 40;
    const isPastThreshold = Math.abs(lastDx) >= width * 0.25;

    if ((isFlick || isPastThreshold) && lastDx < 0 && idx < TABS.length - 1) {
      switchTab(TABS[idx + 1]);
    } else if ((isFlick || isPastThreshold) && lastDx > 0 && idx > 0) {
      switchTab(TABS[idx - 1]);
    } else {
      setTrackPosition(idx, 0);
    }
    lastDx = 0;
  }

  mainContent.addEventListener('touchend', finishSwipe, { passive: true });
  mainContent.addEventListener('touchcancel', finishSwipe, { passive: true });

  floatingToggleBtn.addEventListener('click', () => {
    const active = appShell.classList.toggle('floating-mode');
    floatingToggleBtn.classList.toggle('active', active);
    showToast(active ? 'Compact floating view' : 'Standard view');
  });

  historyBtn.addEventListener('click', openHistory);
  closeHistoryBtn.addEventListener('click', closeHistory);
  historyDrawer.addEventListener('click', (e) => {
    if (e.target === historyDrawer) closeHistory();
    const row = e.target.closest('.history-row');
    if (row && row.dataset.histVal) {
      calcView.useHistoryItem(row.dataset.histVal);
      closeHistory();
    }
  });

  clearHistoryBtn.addEventListener('click', () => {
    history = [];
    saveHistory(history);
    renderHistoryDrawer();
    calcView.render();
    showToast('History cleared');
  });

  const currentDefaultCurrency = loadDefaultCurrency();
  defaultCurrencySelect.innerHTML = CURRENCIES.map(
    (c) => `<option value="${c.code}" ${c.code === currentDefaultCurrency ? 'selected' : ''}>${c.code} (${c.symbol}) — ${escapeHtml(c.name)}</option>`
  ).join('');

  defaultCurrencySelect.addEventListener('change', () => {
    const code = defaultCurrencySelect.value;
    saveDefaultCurrency(code);
    converterView.render();
    financeView.render();
    const meta = CURRENCIES.find((c) => c.code === code);
    showToast(`Currency: ${code} (${meta?.symbol || ''})`);
  });

  settingsBtn.addEventListener('click', openSettings);
  closeSettingsBtn.addEventListener('click', closeSettings);
  settingsDrawer.addEventListener('click', (e) => {
    if (e.target === settingsDrawer) closeSettings();
    const themeChip = e.target.closest('[data-set-theme]');
    if (themeChip) {
      applyTheme(themeChip.dataset.setTheme);
      showToast(`Theme: ${themeChip.dataset.setTheme.charAt(0).toUpperCase() + themeChip.dataset.setTheme.slice(1)}`);
      return;
    }
    const hapticChip = e.target.closest('[data-set-haptic]');
    if (hapticChip) {
      const enabled = hapticChip.dataset.setHaptic === 'true';
      applyHaptic(enabled);
      if (enabled) triggerHaptic(14);
      showToast(`Haptic feedback: ${enabled ? 'On' : 'Off'}`);
    }
  });
  clearCacheRefreshBtn.addEventListener('click', clearUiCacheAndRefresh);

  appShell.addEventListener(
    'pointerdown',
    (e) => {
      ensureBackGuard();
      const target = e.target.closest('button, .unit-card, .history-row, .peek-item');
      if (!target || target.disabled) return;
      triggerHaptic(target.classList.contains('equals') ? 14 : 9);
    },
    { passive: true }
  );

  function ensureBackGuard() {
    try {
      if (!window.history.state || !window.history.state.__miuiGuard) {
        window.history.pushState({ __miuiGuard: true }, '', window.location.href);
      }
    } catch {
      // Ignore in restricted contexts
    }
  }

  function handleBackNavigation() {
    if (settingsDrawer.classList.contains('open')) {
      closeSettings();
      return true;
    }
    if (historyDrawer.classList.contains('open')) {
      closeHistory();
      return true;
    }
    if (currentTab === 'converter' && converterView.handleBack()) {
      return true;
    }
    if (currentTab === 'finance' && financeView.handleBack()) {
      return true;
    }
    if (currentTab !== 'calculator') {
      switchTab('calculator');
      return true;
    }
    return false;
  }

  window.addEventListener('popstate', () => {
    handleBackNavigation();
    ensureBackGuard();
  });

  document.addEventListener('keydown', (e) => {
    const modalOpen = historyDrawer.classList.contains('open') || settingsDrawer.classList.contains('open');
    if (currentTab === 'calculator' && !modalOpen) {
      calcView.handleKeyboard(e);
    } else if (e.key === 'Escape' && modalOpen) {
      closeHistory();
      closeSettings();
    }
  });

  if (window.location.search.includes('_cb=')) {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('_cb');
    window.history.replaceState(null, '', cleanUrl.toString());
  }

  ensureBackGuard();

  applyTheme(initialTheme);
  applyHaptic(hapticEnabled);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {
        // Non-fatal in dev or unsupported contexts
      });
  }
}

initApp();
