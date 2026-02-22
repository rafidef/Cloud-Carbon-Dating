// regions.js - Region data with carbon intensity, coordinates, and greenness scores
// Carbon intensity in gCO2eq/kWh sourced from ElectricityMap / WattTime estimates

const REGIONS = {
  aws: [
    { id: 'us-east-1',      name: 'US East (N. Virginia)',    country: 'US', lat: 38.9,  lng: -77.0,  intensity: 386, zone: 'US-MIDA-PJM' },
    { id: 'us-east-2',      name: 'US East (Ohio)',           country: 'US', lat: 40.4,  lng: -82.9,  intensity: 490, zone: 'US-MIDW-MECS' },
    { id: 'us-west-1',      name: 'US West (N. California)',  country: 'US', lat: 37.8,  lng: -122.4, intensity: 210, zone: 'US-CAL-CISO' },
    { id: 'us-west-2',      name: 'US West (Oregon)',         country: 'US', lat: 45.5,  lng: -122.6, intensity: 128, zone: 'US-NW-BPAT' },
    { id: 'ca-central-1',   name: 'Canada (Central)',         country: 'CA', lat: 45.5,  lng: -73.6,  intensity: 23,  zone: 'CA-QC' },
    { id: 'eu-west-1',      name: 'Europe (Ireland)',         country: 'IE', lat: 53.3,  lng: -6.2,   intensity: 295, zone: 'IE' },
    { id: 'eu-west-2',      name: 'Europe (London)',          country: 'GB', lat: 51.5,  lng: -0.1,   intensity: 231, zone: 'GB' },
    { id: 'eu-west-3',      name: 'Europe (Paris)',           country: 'FR', lat: 48.8,  lng: 2.3,    intensity: 51,  zone: 'FR' },
    { id: 'eu-central-1',   name: 'Europe (Frankfurt)',       country: 'DE', lat: 50.1,  lng: 8.7,    intensity: 411, zone: 'DE' },
    { id: 'eu-north-1',     name: 'Europe (Stockholm)',       country: 'SE', lat: 59.3,  lng: 18.1,   intensity: 10,  zone: 'SE' },
    { id: 'ap-southeast-1', name: 'Asia Pacific (Singapore)', country: 'SG', lat: 1.3,   lng: 103.8,  intensity: 408, zone: 'SG' },
    { id: 'ap-southeast-2', name: 'Asia Pacific (Sydney)',    country: 'AU', lat: -33.8, lng: 151.2,  intensity: 650, zone: 'AU-NSW' },
    { id: 'ap-northeast-1', name: 'Asia Pacific (Tokyo)',     country: 'JP', lat: 35.7,  lng: 139.7,  intensity: 457, zone: 'JP-TK' },
    { id: 'ap-south-1',     name: 'Asia Pacific (Mumbai)',    country: 'IN', lat: 19.1,  lng: 72.9,   intensity: 713, zone: 'IN-WE' },
    { id: 'sa-east-1',      name: 'South America (São Paulo)',country: 'BR', lat: -23.5, lng: -46.6,  intensity: 74,  zone: 'BR-CS' },
    { id: 'af-south-1',     name: 'Africa (Cape Town)',       country: 'ZA', lat: -33.9, lng: 18.4,   intensity: 900, zone: 'ZA' },
    { id: 'me-south-1',     name: 'Middle East (Bahrain)',    country: 'BH', lat: 26.0,  lng: 50.6,   intensity: 594, zone: 'BH' },
  ],
  gcp: [
    { id: 'us-central1',        name: 'Iowa',               country: 'US', lat: 41.8,  lng: -93.1,  intensity: 453, zone: 'US-MIDW-MECS' },
    { id: 'us-east1',           name: 'South Carolina',     country: 'US', lat: 33.8,  lng: -81.2,  intensity: 420, zone: 'US-SE-SERC' },
    { id: 'us-east4',           name: 'Northern Virginia',  country: 'US', lat: 38.9,  lng: -77.4,  intensity: 386, zone: 'US-MIDA-PJM' },
    { id: 'us-west1',           name: 'Oregon',             country: 'US', lat: 45.5,  lng: -121.2, intensity: 128, zone: 'US-NW-BPAT' },
    { id: 'us-west2',           name: 'Los Angeles',        country: 'US', lat: 34.1,  lng: -118.2, intensity: 220, zone: 'US-CAL-LADWP' },
    { id: 'europe-west1',       name: 'Belgium',            country: 'BE', lat: 50.9,  lng: 4.5,    intensity: 167, zone: 'BE' },
    { id: 'europe-west2',       name: 'London',             country: 'GB', lat: 51.5,  lng: -0.1,   intensity: 231, zone: 'GB' },
    { id: 'europe-west3',       name: 'Frankfurt',          country: 'DE', lat: 50.1,  lng: 8.7,    intensity: 411, zone: 'DE' },
    { id: 'europe-west4',       name: 'Netherlands',        country: 'NL', lat: 52.3,  lng: 5.3,    intensity: 282, zone: 'NL' },
    { id: 'europe-north1',      name: 'Finland',            country: 'FI', lat: 60.2,  lng: 25.0,   intensity: 42,  zone: 'FI' },
    { id: 'asia-east1',         name: 'Taiwan',             country: 'TW', lat: 24.1,  lng: 120.7,  intensity: 509, zone: 'TW' },
    { id: 'asia-southeast1',    name: 'Singapore',          country: 'SG', lat: 1.3,   lng: 103.8,  intensity: 408, zone: 'SG' },
    { id: 'asia-northeast1',    name: 'Tokyo',              country: 'JP', lat: 35.7,  lng: 139.7,  intensity: 457, zone: 'JP-TK' },
    { id: 'asia-south1',        name: 'Mumbai',             country: 'IN', lat: 19.1,  lng: 72.9,   intensity: 713, zone: 'IN-WE' },
    { id: 'northamerica-northeast1', name: 'Montréal',      country: 'CA', lat: 45.5,  lng: -73.6,  intensity: 23,  zone: 'CA-QC' },
    { id: 'southamerica-east1', name: 'São Paulo',          country: 'BR', lat: -23.5, lng: -46.6,  intensity: 74,  zone: 'BR-CS' },
  ],
  azure: [
    { id: 'eastus',             name: 'East US',            country: 'US', lat: 37.3,  lng: -79.4,  intensity: 386, zone: 'US-MIDA-PJM' },
    { id: 'eastus2',            name: 'East US 2',          country: 'US', lat: 36.6,  lng: -78.4,  intensity: 386, zone: 'US-MIDA-PJM' },
    { id: 'westus',             name: 'West US',            country: 'US', lat: 37.8,  lng: -122.4, intensity: 210, zone: 'US-CAL-CISO' },
    { id: 'westus2',            name: 'West US 2',          country: 'US', lat: 47.2,  lng: -119.9, intensity: 128, zone: 'US-NW-BPAT' },
    { id: 'centralus',          name: 'Central US',         country: 'US', lat: 41.6,  lng: -93.6,  intensity: 470, zone: 'US-MIDW-MECS' },
    { id: 'canadacentral',      name: 'Canada Central',     country: 'CA', lat: 43.7,  lng: -79.4,  intensity: 40,  zone: 'CA-ON' },
    { id: 'canadaeast',         name: 'Canada East',        country: 'CA', lat: 46.8,  lng: -71.2,  intensity: 23,  zone: 'CA-QC' },
    { id: 'northeurope',        name: 'North Europe',       country: 'IE', lat: 53.3,  lng: -6.2,   intensity: 295, zone: 'IE' },
    { id: 'westeurope',         name: 'West Europe',        country: 'NL', lat: 52.4,  lng: 4.9,    intensity: 282, zone: 'NL' },
    { id: 'uksouth',            name: 'UK South',           country: 'GB', lat: 50.9,  lng: -0.5,   intensity: 231, zone: 'GB' },
    { id: 'francecentral',      name: 'France Central',     country: 'FR', lat: 46.3,  lng: 2.2,    intensity: 51,  zone: 'FR' },
    { id: 'germanywestcentral', name: 'Germany West Central',country:'DE', lat: 50.1,  lng: 8.7,    intensity: 411, zone: 'DE' },
    { id: 'norwayeast',         name: 'Norway East',        country: 'NO', lat: 59.9,  lng: 10.8,   intensity: 8,   zone: 'NO-NO1' },
    { id: 'swedencentral',      name: 'Sweden Central',     country: 'SE', lat: 60.7,  lng: 17.1,   intensity: 10,  zone: 'SE' },
    { id: 'eastasia',           name: 'East Asia',          country: 'HK', lat: 22.3,  lng: 114.2,  intensity: 590, zone: 'HK' },
    { id: 'southeastasia',      name: 'Southeast Asia',     country: 'SG', lat: 1.3,   lng: 103.8,  intensity: 408, zone: 'SG' },
    { id: 'japaneast',          name: 'Japan East',         country: 'JP', lat: 35.7,  lng: 139.7,  intensity: 457, zone: 'JP-TK' },
    { id: 'australiaeast',      name: 'Australia East',     country: 'AU', lat: -33.8, lng: 151.2,  intensity: 650, zone: 'AU-NSW' },
    { id: 'brazilsouth',        name: 'Brazil South',       country: 'BR', lat: -23.5, lng: -46.6,  intensity: 74,  zone: 'BR-CS' },
    { id: 'southafricanorth',   name: 'South Africa North', country: 'ZA', lat: -26.2, lng: 28.0,   intensity: 900, zone: 'ZA' },
  ]
};

// Get greenness score 0-100 (100 = cleanest)
function getGreennessScore(intensity) {
  // Scale: 0 gCO2/kWh = 100, 1000 gCO2/kWh = 0
  return Math.max(0, Math.min(100, Math.round(100 - (intensity / 10))));
}

// Assign greenness class
function getGreennessClass(intensity) {
  if (intensity < 100) return 'green';
  if (intensity < 300) return 'yellow-green';
  if (intensity < 500) return 'yellow';
  if (intensity < 700) return 'orange';
  return 'red';
}

// Get all regions for a provider, sorted by intensity
function getRegionsSorted(provider) {
  return [...REGIONS[provider]].sort((a, b) => a.intensity - b.intensity);
}

// Get top N greenest regions for a provider
function getGreenestRegions(provider, n = 5) {
  return getRegionsSorted(provider).slice(0, n);
}

// Get region by id and provider
function getRegion(provider, id) {
  return REGIONS[provider]?.find(r => r.id === id) || null;
}

// All regions flat
function getAllRegions() {
  return [
    ...REGIONS.aws.map(r => ({ ...r, provider: 'aws' })),
    ...REGIONS.gcp.map(r => ({ ...r, provider: 'gcp' })),
    ...REGIONS.azure.map(r => ({ ...r, provider: 'azure' })),
  ];
}

export { REGIONS, getGreennessScore, getGreennessClass, getRegionsSorted, getGreenestRegions, getRegion, getAllRegions };
