// scheduler.js - Workload optimization: temporal and spatial shifting
import { REGIONS, getRegionsSorted } from './regions.js';
import { generateHistory } from './grid-data.js';

// Find greenest time window in next 24h for region
function findGreenestTimeSlot(provider, regionId, durationHours = 1) {
    const history = generateHistory(provider, regionId, 48);
    // Use second half as "future" (hours 24-48)
    const future = history.slice(24);

    // Find minimum window of durationHours
    let minTotal = Infinity;
    let minStart = 0;
    for (let i = 0; i <= future.length - durationHours; i++) {
        const windowTotal = future.slice(i, i + durationHours).reduce((s, e) => s + e.intensity, 0);
        if (windowTotal < minTotal) {
            minTotal = windowTotal;
            minStart = i;
        }
    }

    const now = new Date();
    const greenestTime = new Date(now.getTime() + minStart * 3600 * 1000);
    const currentIntensity = history[24]?.intensity || 400;
    const greenestIntensity = Math.round(minTotal / durationHours);

    const savingsPercent = Math.round(((currentIntensity - greenestIntensity) / currentIntensity) * 100);

    return {
        startTime: greenestTime.toLocaleString([], {
            weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: true
        }),
        hoursFromNow: minStart,
        greenestIntensity,
        currentIntensity,
        savingsPercent: Math.max(0, savingsPercent),
        savingsGrams: Math.max(0, currentIntensity - greenestIntensity)
    };
}

// Find greenest region for a provider
function findGreenestRegion(provider) {
    const sorted = getRegionsSorted(provider);
    return sorted.slice(0, 5).map(r => ({
        id: r.id,
        name: r.name,
        country: r.country,
        intensity: r.intensity,
        greenScore: Math.round(100 - (r.intensity / 10))
    }));
}

// Calculate savings from moving workload to greenest region
function calculateRegionSavings(provider, fromRegionId, toRegionId, wattage, durationHours) {
    const fromRegion = REGIONS[provider]?.find(r => r.id === fromRegionId);
    const toRegion = REGIONS[provider]?.find(r => r.id === toRegionId);
    if (!fromRegion || !toRegion) return null;

    const energyKWh = (wattage / 1000) * durationHours;
    const fromCarbon = energyKWh * fromRegion.intensity;
    const toCarbon = energyKWh * toRegion.intensity;
    const savingsG = fromCarbon - toCarbon;
    const savingsPercent = Math.round((savingsG / fromCarbon) * 100);

    return {
        fromRegion: fromRegion.name,
        toRegion: toRegion.name,
        fromIntensity: fromRegion.intensity,
        toIntensity: toRegion.intensity,
        savingsGrams: Math.round(savingsG),
        savingsPercent: Math.max(0, savingsPercent),
        recommendMove: savingsPercent > 10
    };
}

// Get workload optimization suggestions
function getOptimizations(provider, regionId, services, durationHours) {
    const suggestions = [];

    // Temporal shifting suggestion
    const timeSlot = findGreenestTimeSlot(provider, regionId, durationHours);
    if (timeSlot.savingsPercent > 5) {
        suggestions.push({
            type: 'temporal',
            title: 'Delay to Greener Window',
            description: `Run at ${timeSlot.startTime} (${timeSlot.hoursFromNow}h from now) when the grid is powered by ${Math.round(100 - timeSlot.greenestIntensity / 10)}% renewables`,
            savings: `${timeSlot.savingsPercent}% less CO₂`,
            savingsPercent: timeSlot.savingsPercent,
            icon: '⏰',
            priority: timeSlot.savingsPercent > 30 ? 'high' : 'medium'
        });
    }

    // Spatial shifting suggestion
    const greenestRegions = findGreenestRegion(provider);
    const currentRegion = REGIONS[provider]?.find(r => r.id === regionId);
    if (currentRegion && greenestRegions[0] && greenestRegions[0].intensity < currentRegion.intensity * 0.8) {
        suggestions.push({
            type: 'spatial',
            title: 'Move to Greener Region',
            description: `Migrate to ${greenestRegions[0].name} (${greenestRegions[0].intensity} gCO₂/kWh vs ${currentRegion.intensity} gCO₂/kWh current)`,
            savings: `${Math.round((1 - greenestRegions[0].intensity / currentRegion.intensity) * 100)}% less CO₂`,
            savingsPercent: Math.round((1 - greenestRegions[0].intensity / currentRegion.intensity) * 100),
            icon: '🌍',
            priority: 'high'
        });
    }

    // Scheduling pattern
    suggestions.push({
        type: 'pattern',
        title: 'Off-Peak Batch Jobs',
        description: 'Schedule non-urgent batch jobs between 11am–3pm local time when solar generation peaks',
        savings: '15–40% less CO₂',
        savingsPercent: 25,
        icon: '🌞',
        priority: 'medium'
    });

    // Right-sizing
    suggestions.push({
        type: 'efficiency',
        title: 'Instance Right-Sizing',
        description: 'Reduce over-provisioned instances by 20–30% using auto-scaling and Spot/Preemptible instances',
        savings: '20–30% less energy',
        savingsPercent: 25,
        icon: '⚡',
        priority: 'low'
    });

    return suggestions.sort((a, b) => b.savingsPercent - a.savingsPercent);
}

export { findGreenestTimeSlot, findGreenestRegion, calculateRegionSavings, getOptimizations };
