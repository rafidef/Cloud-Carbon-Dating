// grid-data.js - Simulated real-time grid carbon intensity streaming
// Mimics real ElectricityMap / WattTime API behavior with realistic patterns

import { REGIONS } from './regions.js';

// Live intensity state per zone (starts at base values with noise)
const liveIntensity = {};

// Initialize live state
function initLiveIntensity() {
    for (const provider of ['aws', 'gcp', 'azure']) {
        for (const region of REGIONS[provider]) {
            if (!liveIntensity[region.zone]) {
                liveIntensity[region.zone] = {
                    base: region.intensity,
                    current: region.intensity * (0.9 + Math.random() * 0.2),
                    trend: (Math.random() - 0.5) * 0.1,
                    lastUpdate: Date.now()
                };
            }
        }
    }
}

// Time-of-day multiplier (solar dip at midday, demand peak evening)
function getTimeOfDayMultiplier(zone) {
    const now = new Date();
    // Approximate local hour from timezone offset based on zone prefix
    let hourOffset = 0;
    if (zone.startsWith('EU') || zone.startsWith('GB') || zone.startsWith('IE') ||
        zone.startsWith('FR') || zone.startsWith('BE') || zone.startsWith('NL') ||
        zone.startsWith('DE') || zone.startsWith('FI') || zone.startsWith('SE') ||
        zone.startsWith('NO')) {
        hourOffset = 1;
    } else if (zone.startsWith('JP') || zone.startsWith('SG') || zone.startsWith('TW') ||
        zone.startsWith('HK') || zone.startsWith('AU') || zone.startsWith('IN')) {
        hourOffset = 8;
    } else if (zone.startsWith('BR') || zone.startsWith('CA-QC')) {
        hourOffset = -3;
    } else if (zone.startsWith('US-CAL')) {
        hourOffset = -8;
    } else if (zone.startsWith('US-NW')) {
        hourOffset = -7;
    } else {
        hourOffset = -5;
    }

    const localHour = (now.getUTCHours() + hourOffset + 24) % 24;

    // Sinusoidal day/night pattern: high at night (no solar), low midday
    // Morning ramp, solar dip midday, evening peak, night baseline
    let multiplier = 1.0;
    if (localHour >= 0 && localHour < 6) {
        // Night - moderate demand, no solar
        multiplier = 1.1 + Math.sin((localHour / 6) * Math.PI) * 0.1;
    } else if (localHour >= 6 && localHour < 12) {
        // Morning ramp up then solar kicks in
        multiplier = 1.2 - (localHour - 6) / 6 * 0.4;
    } else if (localHour >= 12 && localHour < 17) {
        // Solar peak - cleanest power
        multiplier = 0.8 + Math.sin(((localHour - 12) / 5) * Math.PI) * 0.05;
    } else if (localHour >= 17 && localHour < 21) {
        // Evening peak demand - dirtiest
        multiplier = 0.85 + ((localHour - 17) / 4) * 0.3;
    } else {
        // Late night settling
        multiplier = 1.15 - ((localHour - 21) / 3) * 0.05;
    }

    return multiplier;
}

// Add realistic noise to simulate real-time fluctuations
function addNoise(value, noisePercent = 0.03) {
    const noise = (Math.random() - 0.5) * 2 * noisePercent * value;
    return value + noise;
}

// Update live intensity for a zone
function updateZoneIntensity(zone) {
    if (!liveIntensity[zone]) return null;
    const state = liveIntensity[zone];
    const now = Date.now();
    const dt = (now - state.lastUpdate) / 1000; // seconds

    // Drift toward base with time-of-day adjustment
    const targetIntensity = state.base * getTimeOfDayMultiplier(zone);

    // Slow mean reversion
    state.current += (targetIntensity - state.current) * 0.1 * Math.min(dt / 30, 1);

    // Add noise
    state.current = addNoise(state.current, 0.02);
    state.current = Math.max(state.base * 0.5, Math.min(state.base * 1.5, state.current));
    state.lastUpdate = now;

    return Math.round(state.current);
}

// Fetch current intensity for a region
let lastApiFetchTime = {};
let cachedApiData = {};

function fetchGridIntensity(provider, regionId) {
    const region = REGIONS[provider] && REGIONS[provider].find(r => r.id === regionId);
    if (!region) return null;

    const apiKey = localStorage.getItem('cloudCarbonApiKey');
    const now = Date.now();

    // LIVE API MODE
    if (apiKey) {
        // Cache API responses for 5 minutes (300,000 ms) to avoid rate limits
        if (!cachedApiData[regionId] || (now - (lastApiFetchTime[regionId] || 0) > 300000)) {
            // First time or cache expired, return cached data while fetching new data asynchronously
            lastApiFetchTime[regionId] = now;

            // Background fetch to Electricity Maps
            fetch(`https://api.electricitymaps.com/v3/carbon-intensity/latest?lat=${region.lat}&lon=${region.lng}`, {
                headers: { 'auth-token': apiKey }
            })
                .then(res => res.json())
                .then(data => {
                    if (data && data.carbonIntensity !== undefined) {
                        // New Electricity Maps v3 API format
                        cachedApiData[regionId] = {
                            zone: data.zone || region.zone,
                            intensity: Math.round(data.carbonIntensity),
                            unit: 'gCO2eq/kWh',
                            source: 'Live (Electricity Maps)',
                            timestamp: new Date().toISOString(),
                            renewablePercent: "?"
                        };
                    } else if (data && data.data && data.data.carbonIntensity !== undefined) {
                        // Old / wrapper format
                        cachedApiData[regionId] = {
                            zone: data.countryCode || region.zone,
                            intensity: Math.round(data.data.carbonIntensity),
                            unit: 'gCO2eq/kWh',
                            source: 'Live (Electricity Maps)',
                            timestamp: new Date().toISOString(),
                            renewablePercent: data.data.fossilFuelPercentage !== null && data.data.fossilFuelPercentage !== undefined ?
                                Math.round(100 - data.data.fossilFuelPercentage) : "?"
                        };
                    }
                })
                .catch(err => {
                    console.error("Electricity Maps API Error:", err);
                    // Fallback to simulation if fetch fails
                });
        }

        // Return latest cached API data, or fallback to simulation initially
        if (cachedApiData[regionId]) {
            return cachedApiData[regionId];
        }
    }

    // SIMULATION MODE
    if (!liveIntensity[region.zone]) initLiveIntensity();

    return {
        zone: region.zone,
        intensity: updateZoneIntensity(region.zone),
        unit: 'gCO2eq/kWh',
        source: 'Simulated (ElectricityMap)',
        timestamp: new Date().toISOString(),
        renewablePercent: Math.round(Math.max(5, Math.min(95, 100 - (liveIntensity[region.zone]?.current || region.intensity) / 10)))
    };
}

// Generate historical data for past N hours
function generateHistory(provider, regionId, hours = 24) {
    const region = REGIONS[provider]?.find(r => r.id === regionId);
    if (!region) return [];

    const data = [];
    const now = Date.now();

    for (let i = hours; i >= 0; i--) {
        const timestamp = new Date(now - i * 3600 * 1000);
        const localHour = timestamp.getUTCHours();

        // Reconstruct approximate intensity at that hour
        let multiplier = 1.0;
        if (localHour >= 12 && localHour < 17) multiplier = 0.82;
        else if (localHour >= 17 && localHour < 21) multiplier = 1.15;
        else if (localHour >= 0 && localHour < 6) multiplier = 1.08;
        else if (localHour >= 6 && localHour < 12) multiplier = 1.0 - (localHour - 6) / 6 * 0.18;
        else multiplier = 1.1;

        const intensity = Math.round(addNoise(region.intensity * multiplier, 0.05));
        data.push({
            timestamp: timestamp.toISOString(),
            label: timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            intensity: Math.max(1, intensity)
        });
    }
    return data;
}

// Get the greenest time window in next 24h for a given region
function findGreenestTimeWindow(provider, regionId) {
    const history = generateHistory(provider, regionId, 48);
    // Next 24h ~ estimate future by pattern (hours 24-48 in our dataset represent tomorrow)
    const future = history.slice(24);
    const minEntry = future.reduce((min, e) => e.intensity < min.intensity ? e : min, future[0]);
    return {
        time: minEntry?.label || '12:00',
        intensity: minEntry?.intensity || 0,
        savings: Math.round(((history[24]?.intensity || 400) - (minEntry?.intensity || 200)) / (history[24]?.intensity || 400) * 100)
    };
}

// Subscribe to live updates (returns unsubscribe fn)
function subscribeToGridUpdates(provider, regionId, callback, intervalMs = 3000) {
    initLiveIntensity();
    const tick = () => {
        const data = fetchGridIntensity(provider, regionId);
        if (data) callback(data);
    };
    tick();
    const id = setInterval(tick, intervalMs);
    return () => clearInterval(id);
}

export {
    initLiveIntensity,
    fetchGridIntensity,
    generateHistory,
    findGreenestTimeWindow,
    subscribeToGridUpdates
};
