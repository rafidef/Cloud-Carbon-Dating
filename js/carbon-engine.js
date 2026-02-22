// carbon-engine.js - Core carbon calculation engine

// Service power consumption estimates (Watts average)
const SERVICE_POWER = {
    // AWS
    'ec2-t3.micro': { watts: 4, label: 'EC2 t3.micro', provider: 'aws', category: 'compute' },
    'ec2-t3.small': { watts: 7, label: 'EC2 t3.small', provider: 'aws', category: 'compute' },
    'ec2-t3.medium': { watts: 14, label: 'EC2 t3.medium', provider: 'aws', category: 'compute' },
    'ec2-t3.large': { watts: 22, label: 'EC2 t3.large', provider: 'aws', category: 'compute' },
    'ec2-m5.large': { watts: 35, label: 'EC2 m5.large', provider: 'aws', category: 'compute' },
    'ec2-m5.xlarge': { watts: 70, label: 'EC2 m5.xlarge', provider: 'aws', category: 'compute' },
    'ec2-c5.2xlarge': { watts: 140, label: 'EC2 c5.2xlarge', provider: 'aws', category: 'compute' },
    'ec2-p3.8xlarge': { watts: 750, label: 'EC2 p3.8xlarge (GPU)', provider: 'aws', category: 'gpu' },
    'rds-t3.small': { watts: 7, label: 'RDS t3.small', provider: 'aws', category: 'database' },
    'rds-m5.large': { watts: 42, label: 'RDS m5.large', provider: 'aws', category: 'database' },
    's3-storage': { watts: 0.0002, label: 'S3 (per GB stored)', provider: 'aws', category: 'storage', perUnit: 'GB' },
    'lambda': { watts: 0.9, label: 'Lambda (per million invocations)', provider: 'aws', category: 'serverless' },
    'eks-cluster': { watts: 250, label: 'EKS Cluster', provider: 'aws', category: 'compute' },

    // GCP
    'gce-n1-standard-1': { watts: 10, label: 'GCE n1-standard-1', provider: 'gcp', category: 'compute' },
    'gce-n1-standard-4': { watts: 40, label: 'GCE n1-standard-4', provider: 'gcp', category: 'compute' },
    'gce-n2-standard-8': { watts: 80, label: 'GCE n2-standard-8', provider: 'gcp', category: 'compute' },
    'gce-a2-highgpu-1g': { watts: 370, label: 'GCE a2 GPU (A100)', provider: 'gcp', category: 'gpu' },
    'gcs-storage': { watts: 0.0002, label: 'GCS (per GB stored)', provider: 'gcp', category: 'storage', perUnit: 'GB' },
    'cloud-sql': { watts: 35, label: 'Cloud SQL (db-n1-standard-2)', provider: 'gcp', category: 'database' },
    'gke-cluster': { watts: 200, label: 'GKE Cluster', provider: 'gcp', category: 'compute' },
    'cloud-run': { watts: 0.8, label: 'Cloud Run (per millon req)', provider: 'gcp', category: 'serverless' },
    'bigquery': { watts: 5, label: 'BigQuery (per TB scanned)', provider: 'gcp', category: 'analytics', perUnit: 'TB' },

    // Azure
    'vm-b1s': { watts: 4, label: 'Azure VM B1s', provider: 'azure', category: 'compute' },
    'vm-b2s': { watts: 10, label: 'Azure VM B2s', provider: 'azure', category: 'compute' },
    'vm-d4s-v5': { watts: 60, label: 'Azure VM D4s v5', provider: 'azure', category: 'compute' },
    'vm-nc6': { watts: 375, label: 'Azure VM NC6 (GPU)', provider: 'azure', category: 'gpu' },
    'sql-database': { watts: 30, label: 'Azure SQL Database', provider: 'azure', category: 'database' },
    'blob-storage': { watts: 0.0002, label: 'Blob Storage (per GB)', provider: 'azure', category: 'storage', perUnit: 'GB' },
    'aks-cluster': { watts: 220, label: 'AKS Cluster', provider: 'azure', category: 'compute' },
    'azure-functions': { watts: 0.85, label: 'Azure Functions (per million)', provider: 'azure', category: 'serverless' },
    'cosmos-db': { watts: 20, label: 'Cosmos DB (400 RU/s)', provider: 'azure', category: 'database' },
};

// Relatable carbon comparisons
const COMPARISONS = [
    { key: 'flights_nyc_la', label: 'NYC → LA flights', gco2: 204_000, icon: '✈️', singular: 'flight NYC→LA' },
    { key: 'flights_lon_ny', label: 'London → NYC flights', gco2: 369_000, icon: '✈️', singular: 'flight LHR→JFK' },
    { key: 'km_driven', label: 'km driven (avg car)', gco2: 170, icon: '🚗', singular: 'km driven' },
    { key: 'miles_driven', label: 'miles driven', gco2: 273, icon: '🚘', singular: 'mile driven' },
    { key: 'smartphone_charge', label: 'smartphone charges', gco2: 8.22, icon: '📱', singular: 'phone charge' },
    { key: 'trees_year', label: 'tree-years to absorb', gco2: 21_000, icon: '🌳', singular: 'tree-year absorbed' },
    { key: 'beef_burgers', label: 'beef burgers', gco2: 3_000, icon: '🍔', singular: 'beef burger' },
    { key: 'streaming_hours', label: 'hours of streaming', gco2: 36, icon: '📺', singular: 'hour of streaming' },
    { key: 'cups_of_coffee', label: 'cups of coffee', gco2: 200, icon: '☕', singular: 'cup of coffee' },
    { key: 'coal_grams', label: 'grams of coal burned', gco2: 900, icon: '⛏️', singular: 'gram of coal' },
];

// Calculate carbon for a service instance
function calculateCarbonCost({ service, provider, region, durationHours = 1, quantity = 1, gridIntensity = null }) {
    const svc = SERVICE_POWER[service];
    if (!svc) return null;

    // Use provided live intensity or fall back (should be provided from grid-data)
    const intensity = gridIntensity || 400; // gCO2/kWh default

    const powerKW = svc.watts / 1000;
    const energyKWh = powerKW * durationHours * quantity;

    // PUE factor: AWS/GCP ~1.1, Azure ~1.12 (data center overhead)
    const PUE = provider === 'gcp' ? 1.10 : provider === 'aws' ? 1.11 : 1.12;

    const carbonG = energyKWh * intensity * PUE;

    return {
        gCO2: carbonG,
        kgCO2: carbonG / 1000,
        tCO2: carbonG / 1_000_000,
        energyKWh: energyKWh,
        intensity,
        PUE,
        service: svc.label,
        durationHours,
        quantity
    };
}

// Convert gCO2 to relatable terms - returns array of interesting comparisons
function toRelatableTerms(gCO2) {
    return COMPARISONS.map(c => {
        const count = gCO2 / c.gco2;
        const formatted = formatCount(count, c);
        return {
            ...c,
            count,
            formatted,
            display: `${formatted} ${count === 1 ? c.singular : c.label}`
        };
    });
}

function formatCount(count, comparison) {
    if (count < 0.001) return '< 0.001';
    if (count < 1) return count.toFixed(3);
    if (count < 100) return count.toFixed(1);
    if (count < 10000) return Math.round(count).toLocaleString();
    return (count / 1000).toFixed(1) + 'k';
}

// Get most impactful (readable) comparison for a given CO2 amount
function getBestComparison(gCO2) {
    // Find the comparison that gives a value between 0.01 and 999 for best readability
    const candidates = COMPARISONS.filter(c => {
        const count = gCO2 / c.gco2;
        return count >= 0.01 && count < 1000;
    });

    if (candidates.length === 0) return toRelatableTerms(gCO2)[0];

    // Prefer flights, then trees, then anything else
    const preferred = candidates.find(c => c.key.includes('flights')) ||
        candidates.find(c => c.key === 'trees_year') ||
        candidates[0];

    const count = gCO2 / preferred.gco2;
    return {
        ...preferred,
        count,
        display: `${formatCount(count, preferred)} ${preferred.label}`
    };
}

// Guilt score: 0 (pure) → 100 (horrible sinner)
function calculateGuiltScore(monthlyKgCO2) {
    // Reference: avg US household cloud usage ~20-50 kg CO2/month
    // 0-10 kg = very green (score 0-10)
    // 10-100 kg = moderate (score 10-50)
    // 100-1000 kg = bad (score 50-80)
    // 1000+ kg = climate villain (score 80-100)
    if (monthlyKgCO2 <= 0) return 0;
    if (monthlyKgCO2 < 10) return Math.round(monthlyKgCO2);
    if (monthlyKgCO2 < 100) return Math.round(10 + (monthlyKgCO2 - 10) * 0.44);
    if (monthlyKgCO2 < 1000) return Math.round(50 + (monthlyKgCO2 - 100) * 0.033);
    return Math.min(100, Math.round(80 + (monthlyKgCO2 - 1000) * 0.01));
}

// Format CO2 amount for display
function formatCO2(gCO2) {
    if (gCO2 < 1) return `${(gCO2 * 1000).toFixed(2)} mgCO₂`;
    if (gCO2 < 1000) return `${gCO2.toFixed(1)} gCO₂`;
    if (gCO2 < 1_000_000) return `${(gCO2 / 1000).toFixed(2)} kgCO₂`;
    return `${(gCO2 / 1_000_000).toFixed(3)} tCO₂`;
}

// Get services filtered by provider
function getServicesByProvider(provider) {
    return Object.entries(SERVICE_POWER)
        .filter(([, v]) => v.provider === provider)
        .map(([id, data]) => ({ id, ...data }));
}

export {
    SERVICE_POWER,
    COMPARISONS,
    calculateCarbonCost,
    toRelatableTerms,
    getBestComparison,
    calculateGuiltScore,
    formatCO2,
    getServicesByProvider
};
