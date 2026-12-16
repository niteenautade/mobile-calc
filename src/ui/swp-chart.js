/**
 * Pure SVG chart builder for SWP Yearly Graph (zero external dependencies).
 */

import { formatCurrency } from '../engine/math-engine.js';
import { escapeHtml } from './dom-helpers.js';

const SVG_W = 360;
const SVG_H = 228;
const PAD = { top: 20, right: 16, bottom: 30, left: 54 };
const PLOT_W = SVG_W - PAD.left - PAD.right;
const PLOT_H = SVG_H - PAD.top - PAD.bottom;

export function formatCompactIndian(num) {
  const n = Number(num);
  if (!Number.isFinite(n)) return '0';
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1e7) {
    const v = Number((abs / 1e7).toFixed(abs >= 1e9 ? 0 : 1));
    return `${sign}${v} Cr`;
  }
  if (abs >= 1e5) {
    const v = Number((abs / 1e5).toFixed(1));
    return `${sign}${v} L`;
  }
  if (abs >= 1e3) {
    const v = Number((abs / 1e3).toFixed(1));
    return `${sign}${v} K`;
  }
  return `${sign}${Math.round(abs)}`;
}

export function buildSWPChartModel(swpResult) {
  const yearly = swpResult.yearlySchedule || [];
  let cumWithdrawn = 0;
  const points = [
    {
      year: 0,
      label: 'Start (Yr 0)',
      balance: swpResult.principal,
      cumWithdrawn: 0,
      yearInterest: 0,
      yearWithdrawn: 0,
    },
  ];

  for (let i = 0; i < yearly.length; i++) {
    const row = yearly[i];
    cumWithdrawn += row.withdrawn;
    const isDepletedLast = swpResult.depletedAfterMonths !== null && i === yearly.length - 1;
    const exactYear = isDepletedLast ? swpResult.depletedAfterMonths / 12 : row.period;
    const label = isDepletedLast
      ? `Exhausted (${Math.floor(swpResult.depletedAfterMonths / 12)}y ${swpResult.depletedAfterMonths % 12}m)`
      : `Year ${row.period}`;

    points.push({
      year: exactYear,
      label,
      balance: row.closing,
      cumWithdrawn,
      yearInterest: row.interest,
      yearWithdrawn: row.withdrawn,
      isExhaustion: isDepletedLast,
    });
  }

  const maxX = Math.max(1, points[points.length - 1].year);
  let maxVal = 0;
  for (const p of points) {
    if (p.balance > maxVal) maxVal = p.balance;
    if (p.cumWithdrawn > maxVal) maxVal = p.cumWithdrawn;
  }
  const maxY = maxVal > 0 ? maxVal * 1.08 : 1;

  const exhaustionPoint =
    swpResult.depletedAfterMonths !== null
      ? points[points.length - 1]
      : null;

  return { points, maxX, maxY, exhaustionPoint };
}

/**
 * Monotone cubic interpolation path so curves never overshoot below baseline 0.
 */
function buildSmoothPath(coords) {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  if (coords.length === 2) {
    return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)} L ${coords[1].x.toFixed(1)} ${coords[1].y.toFixed(1)}`;
  }

  const n = coords.length;
  const dxs = [];
  const dys = [];
  const slopes = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = Math.max(1e-6, coords[i + 1].x - coords[i].x);
    const dy = coords[i + 1].y - coords[i].y;
    dxs.push(dx);
    dys.push(dy);
    slopes.push(dy / dx);
  }

  const tangents = [slopes[0]];
  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents.push(0);
    } else {
      tangents.push((slopes[i - 1] + slopes[i]) / 2);
    }
  }
  tangents.push(slopes[n - 2]);

  // Fritsch-Carlson monotonicity clamp
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(slopes[i]) < 1e-9) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / slopes[i];
      const b = tangents[i + 1] / slopes[i];
      const mag = Math.hypot(a, b);
      if (mag > 3) {
        const scale = 3 / mag;
        tangents[i] = scale * a * slopes[i];
        tangents[i + 1] = scale * b * slopes[i];
      }
    }
  }

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const dx = dxs[i];
    const cp1x = coords[i].x + dx / 3;
    const cp1y = coords[i].y + (tangents[i] * dx) / 3;
    const cp2x = coords[i + 1].x - dx / 3;
    const cp2y = coords[i + 1].y - (tangents[i + 1] * dx) / 3;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${coords[i + 1].x.toFixed(1)} ${coords[i + 1].y.toFixed(1)}`;
  }
  return d;
}

export function renderSWPChartHTML(swpResult, currencySymbol = '₹') {
  const fmtMoney = (n) => formatCurrency(n, currencySymbol);
  const compactMoney = (n) => {
    const label = formatCompactIndian(n);
    const prefix = /^[A-Z]{2,}$/.test(currencySymbol) ? `${currencySymbol} ` : currencySymbol;
    return `${prefix}${label}`;
  };
  const model = buildSWPChartModel(swpResult);
  const { points, maxX, maxY, exhaustionPoint } = model;

  const toX = (yr) => PAD.left + (yr / maxX) * PLOT_W;
  const toY = (val) => PAD.top + PLOT_H - Math.max(0, Math.min(1, val / maxY)) * PLOT_H;
  const baseY = PAD.top + PLOT_H;

  const balCoords = points.map((p) => ({ x: toX(p.year), y: toY(p.balance) }));
  const withCoords = points.map((p) => ({ x: toX(p.year), y: toY(p.cumWithdrawn) }));

  const balLinePath = buildSmoothPath(balCoords);
  const balAreaPath = `${balLinePath} L ${balCoords[balCoords.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${balCoords[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`;
  const withLinePath = buildSmoothPath(withCoords);

  // Horizontal Y-axis gridlines (4 steps)
  const yGridHTML = [0, 0.25, 0.5, 0.75, 1]
    .map((frac) => {
      const val = maxY * frac;
      const y = toY(val);
      return `
        <line x1="${PAD.left}" y1="${y.toFixed(1)}" x2="${SVG_W - PAD.right}" y2="${y.toFixed(1)}"
          stroke="var(--border-subtle)" stroke-dasharray="${frac === 0 ? 'none' : '3 3'}" stroke-width="1" />
        <text x="${PAD.left - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="var(--text-muted)" font-size="9.5" font-weight="500">
          ${escapeHtml(compactMoney(val))}
        </text>
      `;
    })
    .join('');

  // X-axis year ticks
  const tickCount = Math.min(5, Math.max(2, Math.round(maxX)));
  const xTicksHTML = [];
  for (let i = 0; i <= tickCount; i++) {
    const yr = (maxX * i) / tickCount;
    const x = toX(yr);
    const label = Number.isInteger(yr) ? `Y${yr}` : `Y${yr.toFixed(1)}`;
    xTicksHTML.push(`
      <text x="${x.toFixed(1)}" y="${SVG_H - 9}" text-anchor="${i === 0 ? 'start' : i === tickCount ? 'end' : 'middle'}"
        fill="var(--text-muted)" font-size="9.5" font-weight="500">${label}</text>
    `);
  }

  // Exhaustion or final point callout
  let markerHTML = '';
  if (exhaustionPoint) {
    const ex = toX(exhaustionPoint.year);
    const ey = toY(0);
    const yrs = Math.floor(swpResult.depletedAfterMonths / 12);
    const mos = swpResult.depletedAfterMonths % 12;
    const badgeText = `Exhausted · ${yrs}y ${mos}m`;
    const badgeW = badgeText.length * 5.7 + 16;
    const badgeX = Math.max(PAD.left + 4, Math.min(SVG_W - PAD.right - badgeW - 2, ex - badgeW / 2));
    const badgeY = Math.max(PAD.top + 6, ey - 38);

    markerHTML = `
      <line x1="${ex.toFixed(1)}" y1="${PAD.top}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}"
        stroke="var(--danger)" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.85" />
      <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="9" fill="var(--danger)" opacity="0.22" />
      <circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="4.5" fill="var(--danger)" stroke="var(--bg-elevated)" stroke-width="1.8" />
      <rect x="${badgeX.toFixed(1)}" y="${badgeY.toFixed(1)}" width="${badgeW.toFixed(1)}" height="21" rx="10.5"
        fill="var(--danger)" />
      <text x="${(badgeX + badgeW / 2).toFixed(1)}" y="${(badgeY + 13.8).toFixed(1)}" text-anchor="middle"
        fill="#FFFFFF" font-size="9.5" font-weight="700">${escapeHtml(badgeText)}</text>
    `;
  } else {
    const last = points[points.length - 1];
    const lx = toX(last.year);
    const ly = toY(last.balance);
    markerHTML = `
      <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="8" fill="var(--accent)" opacity="0.22" />
      <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="4.2" fill="var(--accent)" stroke="var(--bg-elevated)" stroke-width="1.8" />
    `;
  }

  const defaultInspect = exhaustionPoint || points[points.length - 1];
  const defX = toX(defaultInspect.year);
  const defBalY = toY(defaultInspect.balance);
  const defWithY = toY(defaultInspect.cumWithdrawn);

  const statusBanner = exhaustionPoint
    ? `<div class="status-banner error"><span>Fund exhausted after ${Math.floor(swpResult.depletedAfterMonths / 12)}y ${swpResult.depletedAfterMonths % 12}m</span><span>Withdrawn: ${fmtMoney(swpResult.totalWithdrawn)}</span></div>`
    : `<div class="status-banner success"><span>Sustains all ${Math.round(swpResult.months / 12)} years</span><span>Final: ${fmtMoney(swpResult.finalValue)}</span></div>`;

  return {
    model,
    coords: { balCoords, withCoords, padLeft: PAD.left, plotW: PLOT_W, padTop: PAD.top, plotH: PLOT_H },
    html: `
      ${statusBanner}
      <div class="card swp-chart-card">
        <div class="swp-legend">
          <span class="swp-legend-item"><i class="swp-dot" style="background:var(--accent);"></i>Balance</span>
          <span class="swp-legend-item"><i class="swp-dot" style="background:var(--success);"></i>Cum. Withdrawn</span>
          ${exhaustionPoint ? `<span class="swp-legend-item"><i class="swp-dot" style="background:var(--danger);"></i>Exhaustion</span>` : ''}
        </div>

        <div id="swpInspectReadout" class="swp-inspect-bar">
          <span class="swp-inspect-yr">${escapeHtml(defaultInspect.label)}</span>
          <span>Bal: <strong>${fmtMoney(defaultInspect.balance)}</strong></span>
          <span>Withdrawn: <strong style="color:var(--success);">${fmtMoney(defaultInspect.cumWithdrawn)}</strong></span>
        </div>

        <svg id="swpChartSvg" class="swp-svg" viewBox="0 0 ${SVG_W} ${SVG_H}" role="img" aria-label="SWP yearly balance and withdrawal chart">
          <defs>
            <linearGradient id="swpBalGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#FF6700" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#FF6700" stop-opacity="0.02" />
            </linearGradient>
          </defs>

          ${yGridHTML}
          ${xTicksHTML.join('')}

          <path d="${balAreaPath}" fill="url(#swpBalGrad)" />
          <path d="${withLinePath}" fill="none" stroke="var(--success)" stroke-width="2" stroke-dasharray="5 3" stroke-linecap="round" />
          <path d="${balLinePath}" fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />

          ${markerHTML}

          <line id="swpCrosshair" x1="${defX.toFixed(1)}" y1="${PAD.top}" x2="${defX.toFixed(1)}" y2="${baseY}"
            stroke="var(--text-muted)" stroke-width="1" stroke-dasharray="2 2" opacity="0.65" />
          <circle id="swpDotWith" cx="${defX.toFixed(1)}" cy="${defWithY.toFixed(1)}" r="3.8"
            fill="var(--success)" stroke="var(--bg-elevated)" stroke-width="1.5" />
          <circle id="swpDotBal" cx="${defX.toFixed(1)}" cy="${defBalY.toFixed(1)}" r="4.2"
            fill="var(--accent)" stroke="var(--bg-elevated)" stroke-width="1.6" />
        </svg>
        <div class="stat-label" style="text-align:center;">Drag or tap chart to inspect any year</div>
      </div>
    `,
  };
}
