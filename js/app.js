// app.js - Main entry point for Cloud Carbon Dating

import { initDashboard, switchProviderRegion } from './dashboard.js';
import { REGIONS, getGreennessClass, getGreennessScore } from './regions.js';
import {
    SERVICE_POWER, calculateCarbonCost, toRelatableTerms,
    getBestComparison, formatCO2, getServicesByProvider
} from './carbon-engine.js';
import { fetchGridIntensity, findGreenestTimeWindow } from './grid-data.js';
import { getOptimizations, findGreenestRegion } from './scheduler.js';

// ══════════════════════════════════════════════
// State
// ══════════════════════════════════════════════
let activeProvider = 'aws'; // Global region map provider
let activeRegionId = 'us-east-1';
let calcProvider = 'aws'; // Calculator specific provider
let infraCart = []; // Array of { id, provider, region, service, durationHours, quantity, gCO2, energyKWh }
let apiSettings = { key: '', enabled: false };

// ══════════════════════════════════════════════
// Provider Tab Switching
// ══════════════════════════════════════════════
function setupProviderTabs() {
    document.querySelectorAll('.provider-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.provider-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            activeProvider = tab.dataset.provider;
            populateRegionSelect(activeProvider);
            populateServiceSelect(activeProvider);
            switchProviderRegion(activeProvider, REGIONS[activeProvider][0].id);
            activeRegionId = REGIONS[activeProvider][0].id;
            updateOptimizations();
        });
    });
}

// ══════════════════════════════════════════════
// Region Select
// ══════════════════════════════════════════════
function populateRegionSelect(provider) {
    const select = document.getElementById('region-select');
    if (!select) return;
    select.innerHTML = REGIONS[provider].map(r => `
    <option value="${r.id}">${r.name} (${r.intensity} gCO₂/kWh)</option>
  `).join('');
    select.value = REGIONS[provider][0].id;
}

// ══════════════════════════════════════════════
// Service Select
// ══════════════════════════════════════════════
function populateServiceSelect(provider) {
    const select = document.getElementById('service-select');
    if (!select) return;
    const services = getServicesByProvider(provider);
    const grouped = {};
    for (const s of services) {
        if (!grouped[s.category]) grouped[s.category] = [];
        grouped[s.category].push(s);
    }
    select.innerHTML = Object.entries(grouped).map(([cat, svcs]) => `
    <optgroup label="${cat.charAt(0).toUpperCase() + cat.slice(1)}">
      ${svcs.map(s => `<option value="${s.id}">${s.label}</option>`).join('')}
    </optgroup>
  `).join('');
}

// ══════════════════════════════════════════════
// Carbon Calculator (Infra Cart) & Settings
// ══════════════════════════════════════════════
function setupSettings() {
    const modal = document.getElementById('settings-modal');
    const openBtn = document.getElementById('settings-btn');
    const closeBtn = document.getElementById('close-settings');
    const saveBtn = document.getElementById('save-settings-btn');
    const input = document.getElementById('api-key-input');
    const badge = document.getElementById('api-mode-badge');

    // Load from local storage
    const saved = localStorage.getItem('cloudCarbonApiKey');
    if (saved) {
        apiSettings.key = saved;
        apiSettings.enabled = true;
        input.value = saved;
        updateBadge();
    }

    openBtn?.addEventListener('click', () => modal?.classList.remove('hidden'));
    closeBtn?.addEventListener('click', () => modal?.classList.add('hidden'));
    modal?.querySelector('.modal-backdrop')?.addEventListener('click', () => modal.classList.add('hidden'));

    saveBtn?.addEventListener('click', () => {
        const val = input.value.trim();
        if (val) {
            apiSettings.key = val;
            apiSettings.enabled = true;
            localStorage.setItem('cloudCarbonApiKey', val);
        } else {
            apiSettings.key = '';
            apiSettings.enabled = false;
            localStorage.removeItem('cloudCarbonApiKey');
        }
        updateBadge();
        modal?.classList.add('hidden');

        // Dispatch event for dashboard to handle key change
        window.dispatchEvent(new CustomEvent('api-settings-changed', { detail: apiSettings }));
    });

    function updateBadge() {
        if (!badge) return;
        if (apiSettings.enabled) {
            badge.innerHTML = `🟢 Live API Data Enabled`;
            badge.style.background = 'rgba(0, 255, 136, 0.15)';
            badge.style.color = 'var(--green)';
            badge.style.borderColor = 'rgba(0, 255, 136, 0.3)';
        } else {
            badge.innerHTML = `⚠️ Running in Simulation Mode (Settings ⚙️)`;
            badge.style.background = 'rgba(245, 158, 11, 0.15)';
            badge.style.color = 'var(--amber)';
            badge.style.borderColor = 'rgba(245, 158, 11, 0.3)';
        }
    }
}

function setupCalculator() {
    setupSettings();

    const form = document.getElementById('carbon-calc-form');
    if (!form) return;

    const calcProvSel = document.getElementById('calc-provider-select');
    const regionSel = document.getElementById('region-select');
    const clearBtn = document.getElementById('clear-cart-btn');

    // Setup initial calculator selects (independent of global tabs)
    populateRegionSelect(calcProvider);
    populateServiceSelect(calcProvider);

    calcProvSel?.addEventListener('change', e => {
        calcProvider = e.target.value;
        populateRegionSelect(calcProvider);
        populateServiceSelect(calcProvider);
    });

    form.addEventListener('submit', e => {
        e.preventDefault();
        addToCart();
    });

    clearBtn?.addEventListener('click', () => {
        infraCart = [];
        renderCart();
    });
}

function addToCart() {
    const serviceId = document.getElementById('service-select')?.value;
    const regionId = document.getElementById('region-select')?.value;
    const duration = parseFloat(document.getElementById('duration-input')?.value) || 720; // Default monthly
    const quantity = parseInt(document.getElementById('quantity-input')?.value) || 1;

    // Get current generic intensity (or fallback)
    const gridData = fetchGridIntensity(calcProvider, regionId);
    if (!gridData) return;

    const result = calculateCarbonCost({
        service: serviceId,
        provider: calcProvider,
        region: regionId,
        durationHours: duration,
        quantity,
        gridIntensity: gridData.intensity
    });

    if (!result) return;

    const regionObj = REGIONS[calcProvider].find(r => r.id === regionId);

    const item = {
        id: Date.now().toString(),
        provider: calcProvider,
        regionId,
        regionName: regionObj ? regionObj.name : regionId,
        serviceId,
        serviceName: result.service,
        durationHours: duration,
        quantity,
        gCO2: result.gCO2,
        energyKWh: result.energyKWh
    };

    infraCart.push(item);
    renderCart();
}

function renderCart() {
    const listEl = document.getElementById('cart-items-list');
    const countEl = document.getElementById('cart-item-count');
    const totalEnergyEl = document.getElementById('cart-total-energy');
    const totalCo2El = document.getElementById('cart-total-co2');

    if (!listEl) return;

    countEl.textContent = infraCart.length;

    if (infraCart.length === 0) {
        listEl.innerHTML = `
          <div style="text-align:center; padding: 2rem 0; color:var(--text-muted); font-size:0.9rem; font-style:italic;">
            Your architecture is currently empty.<br/>Add services from the left to build your cloud.
          </div>
        `;
        totalEnergyEl.textContent = '0.00 kWh';
        totalCo2El.textContent = '0 gCO₂';

        // Notify dashboard
        window.dispatchEvent(new CustomEvent('cart-updated', { detail: { cart: [], totalG: 0 } }));
        return;
    }

    let totalEnergy = 0;
    let totalG = 0;

    listEl.innerHTML = infraCart.map(item => {
        totalEnergy += item.energyKWh;
        totalG += item.gCO2;

        const pLogo = item.provider === 'aws' ? '🟠' : item.provider === 'gcp' ? '🔵' : '🔷';

        return `
            <div class="cart-item">
                <div class="cart-item-info">
                    <div class="cart-item-title">${pLogo} ${item.quantity}x ${item.serviceName}</div>
                    <div class="cart-item-meta">📍 ${item.regionName} | ⏱ ${item.durationHours}h</div>
                </div>
                <div style="display:flex; align-items:center;">
                    <div class="cart-item-cost">
                        <div class="cart-item-co2">${formatCO2(item.gCO2)}</div>
                        <div class="cart-item-meta">${item.energyKWh.toFixed(2)} kWh</div>
                    </div>
                    <button class="cart-item-remove" data-id="${item.id}" aria-label="Remove item">✕</button>
                </div>
            </div>
        `;
    }).join('');

    totalEnergyEl.textContent = `${totalEnergy.toFixed(2)} kWh`;
    totalCo2El.textContent = formatCO2(totalG);

    // Add remove listeners
    listEl.querySelectorAll('.cart-item-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.target.dataset.id;
            infraCart = infraCart.filter(i => i.id !== id);
            renderCart();
        });
    });

    // Notify dashboard to update guilt score and relatable metrics
    window.dispatchEvent(new CustomEvent('cart-updated', { detail: { cart: infraCart, totalG, totalEnergy } }));
}

// ══════════════════════════════════════════════
// Optimizer Panel
// ══════════════════════════════════════════════
function updateOptimizations() {
    const container = document.getElementById('optimizer-cards');
    if (!container) return;
    const suggestions = getOptimizations(activeProvider, activeRegionId, [], 8);
    container.innerHTML = suggestions.map(s => `
    <div class="optimizer-card priority-${s.priority}">
      <div class="opt-header">
        <span class="opt-icon">${s.icon}</span>
        <span class="opt-title">${s.title}</span>
        <span class="opt-badge priority-${s.priority}">${s.priority}</span>
      </div>
      <p class="opt-description">${s.description}</p>
      <div class="opt-footer">
        <span class="opt-savings">💚 Save ${s.savings}</span>
        <div class="opt-bar-bg"><div class="opt-bar" style="width:${s.savingsPercent}%"></div></div>
      </div>
    </div>
  `).join('');
}

// ══════════════════════════════════════════════
// Region Map (CSS Grid heatmap)
// ══════════════════════════════════════════════
function renderRegionMap() {
    const container = document.getElementById('region-map-grid');
    if (!container) return;

    const allRegions = [
        ...REGIONS[activeProvider]
    ].sort((a, b) => a.intensity - b.intensity);

    container.innerHTML = allRegions.map(r => {
        const score = getGreennessScore(r.intensity);
        const cls = getGreennessClass(r.intensity);
        return `
      <div class="map-region-tile ${cls}" title="${r.name}: ${r.intensity} gCO₂/kWh" data-region="${r.id}">
        <span class="tile-country">${r.country}</span>
        <span class="tile-intensity">${r.intensity}</span>
        <div class="tile-bar" style="height:${score}%"></div>
      </div>
    `;
    }).join('');

    // Click to select region
    container.querySelectorAll('.map-region-tile').forEach(tile => {
        tile.addEventListener('click', () => {
            const regionId = tile.dataset.region;
            activeRegionId = regionId;
            const rSel = document.getElementById('region-select');
            if (rSel) rSel.value = regionId;
            switchProviderRegion(activeProvider, regionId);
            updateOptimizations();

            container.querySelectorAll('.map-region-tile').forEach(t => t.classList.remove('selected-tile'));
            tile.classList.add('selected-tile');
        });
    });
}

// ══════════════════════════════════════════════
// Navigation & Scroll
// ══════════════════════════════════════════════
function setupNav() {
    const nav = document.getElementById('main-nav');
    window.addEventListener('scroll', () => {
        nav?.classList.toggle('nav-scrolled', window.scrollY > 60);
    });

    document.querySelectorAll('a[href^="#"]').forEach(a => {
        a.addEventListener('click', e => {
            e.preventDefault();
            const target = document.querySelector(a.getAttribute('href'));
            target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    });

    // Mobile menu toggle
    const menuBtn = document.getElementById('menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    menuBtn?.addEventListener('click', () => {
        mobileMenu?.classList.toggle('open');
    });
}

// ══════════════════════════════════════════════
// Intersection Observer Animations
// ══════════════════════════════════════════════
function setupScrollAnimations() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('animate-in');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

    document.querySelectorAll('.fade-up').forEach(el => observer.observe(el));
}

// ══════════════════════════════════════════════
// Animated particle background for hero
// ══════════════════════════════════════════════
function initCanvasBackground() {
    const canvas = document.getElementById('hero-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let particles = [];
    const resize = () => {
        canvas.width = canvas.offsetWidth;
        canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    class Particle {
        constructor() { this.reset(); }
        reset() {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * canvas.height;
            this.vx = (Math.random() - 0.5) * 0.4;
            this.vy = (Math.random() - 0.5) * 0.4;
            this.r = Math.random() * 2 + 0.5;
            this.alpha = Math.random() * 0.5 + 0.1;
            this.color = Math.random() < 0.6 ? '0, 255, 136' : '245, 158, 11';
        }
        update() {
            this.x += this.vx;
            this.y += this.vy;
            if (this.x < 0 || this.x > canvas.width || this.y < 0 || this.y > canvas.height) this.reset();
        }
        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${this.color}, ${this.alpha})`;
            ctx.fill();
        }
    }

    for (let i = 0; i < 120; i++) particles.push(new Particle());

    function drawConnections() {
        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 100) {
                    ctx.beginPath();
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.strokeStyle = `rgba(0, 255, 136, ${0.12 * (1 - dist / 100)})`;
                    ctx.lineWidth = 0.5;
                    ctx.stroke();
                }
            }
        }
    }

    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawConnections();
        particles.forEach(p => { p.update(); p.draw(); });
        requestAnimationFrame(animate);
    }
    animate();
}

// ══════════════════════════════════════════════
// Ticker: live "API call carbon cost"
// ══════════════════════════════════════════════
function startApiTicker() {
    const ticker = document.getElementById('api-ticker');
    if (!ticker) return;

    const calls = [
        { api: 'S3 GetObject', g: 0.0032, icon: '🪣' },
        { api: 'RDS Query', g: 0.048, icon: '🗄️' },
        { api: 'Lambda Invoke', g: 0.0009, icon: 'λ' },
        { api: 'EC2 API call', g: 0.024, icon: '💻' },
        { api: 'DynamoDB Read', g: 0.0015, icon: '⚡' },
        { api: 'CloudWatch Metric', g: 0.0006, icon: '📊' },
        { api: 'SNS Publish', g: 0.0004, icon: '📨' },
        { api: 'SQS Message', g: 0.0003, icon: '📬' },
    ];

    let idx = 0;
    const updateTicker = () => {
        const call = calls[idx % calls.length];
        const variation = 0.8 + Math.random() * 0.4;
        const g = (call.g * variation).toFixed(4);
        ticker.innerHTML = `
      <span class="ticker-icon">${call.icon}</span>
      <span class="ticker-api">${call.api}</span>
      <span class="ticker-arrow">→</span>
      <span class="ticker-value">${g} gCO₂</span>
    `;
        ticker.classList.remove('ticker-flash');
        void ticker.offsetWidth; // reflow
        ticker.classList.add('ticker-flash');
        idx++;
    };
    updateTicker();
    setInterval(updateTicker, 2200);
}

// ══════════════════════════════════════════════
// Bootstrap
// ══════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
    setupNav();
    setupScrollAnimations();
    initCanvasBackground();

    populateRegionSelect(activeProvider);
    populateServiceSelect(activeProvider);
    setupProviderTabs();
    setupCalculator();
    updateOptimizations();
    renderRegionMap();

    initDashboard();
    startApiTicker();

    // Re-render region map when provider changes
    document.querySelectorAll('.provider-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            setTimeout(renderRegionMap, 50);
        });
    });

    // Year in footer
    const yearEl = document.getElementById('footer-year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
});
