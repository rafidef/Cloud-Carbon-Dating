// dashboard.js - Live dashboard orchestrator

import { fetchGridIntensity, generateHistory, subscribeToGridUpdates } from './grid-data.js';
import { calculateCarbonCost, getBestComparison, calculateGuiltScore, formatCO2 } from './carbon-engine.js';
import { REGIONS, getGreennessClass } from './regions.js';
import { initHistoryChart, initProviderChart, initBreakdownChart, pushDataPoint } from './charts.js';
import { getOptimizations, findGreenestRegion } from './scheduler.js';

let currentProvider = 'aws';
let currentRegionId = 'us-east-1';
let unsubscribeGrid = null;
let historyChart = null;
let totalMonthlyGrams = 0;
let currentCart = [];
let apiEnabled = false;

// Simulated monthly workload baseline (grams CO2)
let monthlyAccumulator = 0;

// Listen for cart updates
window.addEventListener('cart-updated', (e) => {
    currentCart = e.detail.cart;
    totalMonthlyGrams = e.detail.totalG * (720 / (currentCart[0]?.durationHours || 720)); // Approximate scaling

    // Recalculate based on current cart using latest saved intensity
    const lastIntensity = parseFloat(document.getElementById('live-intensity2')?.textContent) || 0;
    updateMonthlyStats(lastIntensity);

    // Update breakdown chart
    updateBreakdownChart();
});

// Listen for API settings changes
window.addEventListener('api-settings-changed', (e) => {
    apiEnabled = e.detail.enabled;
    // Force immediate grid refresh
    if (unsubscribeGrid) {
        unsubscribeGrid();
        startLiveFeed();
    }
});

// Animate counter from old to new value
function animateCounter(el, from, to, duration = 600, decimals = 0) {
    if (!el) return;
    const start = performance.now();
    const diff = to - from;
    const step = ts => {
        const elapsed = ts - start;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = (from + diff * eased).toFixed(decimals);
        if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

// Update the live intensity badge
function updateIntensityDisplay(data) {
    const el = document.getElementById('live-intensity');
    const trendEl = document.getElementById('intensity-trend');
    const renewableEl = document.getElementById('renewable-pct');
    const badgeEl = document.getElementById('intensity-badge');
    const pulseEl = document.getElementById('intensity-pulse');

    if (!el) return;

    const prev = parseFloat(el.textContent) || data.intensity;
    animateCounter(el, prev, data.intensity, 600, 0);

    if (trendEl) {
        const diff = data.intensity - prev;
        trendEl.textContent = diff > 0 ? `▲ ${Math.abs(diff).toFixed(0)}` : diff < 0 ? `▼ ${Math.abs(diff).toFixed(0)}` : '—';
        trendEl.className = `intensity-trend ${diff > 0 ? 'trend-up' : diff < 0 ? 'trend-down' : ''}`;
    }

    if (renewableEl) {
        renewableEl.textContent = `${data.renewablePercent}% renewable`;
    }

    if (badgeEl) {
        const cls = getGreennessClass(data.intensity);
        badgeEl.className = `intensity-badge ${cls}`;
    }

    if (pulseEl) {
        const cls = getGreennessClass(data.intensity);
        pulseEl.className = `pulse-dot ${cls}`;
    }

    // Also update dashboard intensity if active
    const dashInt = document.getElementById('live-intensity2');
    if (dashInt) {
        const dPrev = parseFloat(dashInt.textContent) || data.intensity;
        animateCounter(dashInt, dPrev, data.intensity, 600, 0);

        const dBadge = document.getElementById('intensity-badge2');
        if (dBadge) {
            dBadge.className = `intensity-badge ${getGreennessClass(data.intensity)}`;
            dBadge.textContent = apiEnabled ? 'Live API Data' : 'Simulated Data';
        }
    }
}

// Update guilt meter
function updateGuiltMeter(monthlyKg) {
    const score = calculateGuiltScore(monthlyKg);
    const meterEl = document.getElementById('guilt-meter-fill');
    const scoreEl = document.getElementById('guilt-score');
    const labelEl = document.getElementById('guilt-label');

    if (meterEl) {
        meterEl.style.width = `${score}%`;
        meterEl.className = `guilt-meter-fill ${score < 25 ? 'green' : score < 50 ? 'yellow' : score < 75 ? 'orange' : 'red'}`;
    }
    if (scoreEl) scoreEl.textContent = score;
    if (labelEl) {
        if (score === 0 && monthlyKg === 0) labelEl.textContent = '🌱 Pure as snow';
        else if (score < 25) labelEl.textContent = '🌱 Carbon Champion';
        else if (score < 50) labelEl.textContent = '😐 Could Do Better';
        else if (score < 75) labelEl.textContent = '😬 Heavy Emitter';
        else labelEl.textContent = '💀 Climate Villain';
    }
}

// Update monthly stats based on Cart
function updateMonthlyStats(intensityNow) {
    if (currentCart.length === 0) {
        monthlyAccumulator = 0;
    } else {
        // Calculate total grams based on cart items multiplied by live intensity vs their original intensity
        let totalG = 0;
        currentCart.forEach(item => {
            // Re-calculate with current live intensity
            const pwatts = item.energyKWh / (item.durationHours * item.quantity); // generic back-calculation
            const PUE = item.provider === 'gcp' ? 1.10 : item.provider === 'aws' ? 1.11 : 1.12;
            // scale up to full month (720 hrs)
            const monthlyEnergy = pwatts * 720 * item.quantity;
            totalG += monthlyEnergy * intensityNow * PUE;
        });
        monthlyAccumulator = totalG;
    }

    const kgCO2 = monthlyAccumulator / 1000;

    const monthlyKgEl = document.getElementById('monthly-kg');
    if (monthlyKgEl) {
        const prev = parseFloat(monthlyKgEl.textContent) || 0;
        animateCounter(monthlyKgEl, prev, kgCO2, 800, 1);
    }

    updateGuiltMeter(kgCO2);
    updateRelatableMetrics(monthlyAccumulator);
}

// Update the "in relatable terms" metrics
function updateRelatableMetrics(gCO2) {
    const best = getBestComparison(gCO2);
    const relEl = document.getElementById('relatable-primary');
    if (relEl) {
        relEl.innerHTML = `${best.icon} <span class="relatable-number">${best.count.toFixed(1)}</span> ${best.label}`;
    }

    // Update mini cards
    const cards = [
        { id: 'rel-flights', key: 'flights_nyc_la', gPerUnit: 204000 },
        { id: 'rel-trees', key: 'trees_year', gPerUnit: 21000 },
        { id: 'rel-drives', key: 'km_driven', gPerUnit: 170 },
        { id: 'rel-phones', key: 'smartphone_charge', gPerUnit: 8.22 },
    ];

    for (const card of cards) {
        const el = document.getElementById(card.id);
        if (el) {
            const count = gCO2 / card.gPerUnit;
            el.textContent = count < 0.1 ? '< 0.1' : count < 100 ? count.toFixed(1) : Math.round(count).toLocaleString();
        }
    }
}

// Refresh the region list display
function updateRegionList(provider) {
    const greenest = findGreenestRegion(provider);
    const listEl = document.getElementById('greenest-regions-list');
    if (!listEl) return;

    listEl.innerHTML = greenest.map((r, i) => `
    <div class="region-item ${i === 0 ? 'top-region' : ''}">
      <span class="region-rank">#${i + 1}</span>
      <span class="region-name">${r.name}</span>
      <span class="region-intensity ${getGreennessClass(r.intensity)}">${r.intensity} <small>gCO₂/kWh</small></span>
      <div class="region-bar-bg"><div class="region-bar ${getGreennessClass(r.intensity)}" style="width:${r.greenScore}%"></div></div>
    </div>
  `).join('');
}

// Initialize provider comparison chart data
function getProviderChartData() {
    const calcAvg = provider => {
        const regions = REGIONS[provider];
        return Math.round(regions.reduce((s, r) => s + r.intensity, 0) / regions.length);
    };
    return [
        { label: 'AWS', avgIntensity: calcAvg('aws'), color: '#ff9900' },
        { label: 'GCP', avgIntensity: calcAvg('gcp'), color: '#4285f4' },
        { label: 'Azure', avgIntensity: calcAvg('azure'), color: '#00a8e0' },
    ];
}

// Initialize all charts
function initCharts() {
    // History chart
    const histCtx = document.getElementById('carbon-history-chart')?.getContext('2d');
    if (histCtx) {
        const history = generateHistory(currentProvider, currentRegionId, 24);
        historyChart = initHistoryChart(histCtx, history);
    }

    // Provider comparison chart
    const provCtx = document.getElementById('provider-compare-chart')?.getContext('2d');
    if (provCtx) {
        initProviderChart(provCtx, getProviderChartData());
    }

    // Breakdown donut initially empty
    const donutCtx = document.getElementById('breakdown-chart')?.getContext('2d');
    if (donutCtx) {
        initBreakdownChart(donutCtx, [{ label: 'No Data', value: 1 }]);
    }
}

function updateBreakdownChart() {
    const donutCtx = document.getElementById('breakdown-chart')?.getContext('2d');
    if (!donutCtx) return;

    if (currentCart.length === 0) {
        initBreakdownChart(donutCtx, [{ label: 'No Data', value: 1 }]);
        return;
    }

    // Group by service name
    const grouped = {};
    currentCart.forEach(item => {
        if (!grouped[item.serviceName]) grouped[item.serviceName] = 0;
        grouped[item.serviceName] += item.gCO2;
    });

    const data = Object.entries(grouped).map(([label, value]) => ({ label, value }));
    initBreakdownChart(donutCtx, data);
}

// Start live grid subscription
function startLiveFeed() {
    if (unsubscribeGrid) unsubscribeGrid();

    unsubscribeGrid = subscribeToGridUpdates(currentProvider, currentRegionId, (data) => {
        updateIntensityDisplay(data);
        updateMonthlyStats(data.intensity);
        if (historyChart) pushDataPoint(data.intensity);
    }, 4000);
}

// Switch provider + region
function switchProviderRegion(provider, regionId) {
    currentProvider = provider;
    currentRegionId = regionId;

    // Re-init history chart for new region
    const histCtx = document.getElementById('carbon-history-chart')?.getContext('2d');
    if (histCtx) {
        const history = generateHistory(provider, regionId, 24);
        historyChart = initHistoryChart(histCtx, history);
    }

    updateRegionList(provider);
    startLiveFeed();
}

// Initialize dashboard
function initDashboard() {
    initCharts();
    updateRegionList(currentProvider);
    startLiveFeed();
}

export { initDashboard, switchProviderRegion, currentProvider, currentRegionId };
