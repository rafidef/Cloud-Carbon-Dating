// charts.js - Chart.js integration for carbon visualization

let carbonHistoryChart = null;
let providerCompareChart = null;
let breakdownChart = null;

// Initialize carbon intensity history chart
function initHistoryChart(ctx, data) {
    if (carbonHistoryChart) carbonHistoryChart.destroy();

    const labels = data.map(d => d.label);
    const values = data.map(d => d.intensity);

    // Color points by intensity
    const colors = values.map(v => {
        if (v < 100) return 'rgba(0, 255, 136, 0.9)';
        if (v < 300) return 'rgba(134, 239, 172, 0.9)';
        if (v < 500) return 'rgba(245, 158, 11, 0.9)';
        return 'rgba(239, 68, 68, 0.9)';
    });

    carbonHistoryChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                label: 'Carbon Intensity gCO₂/kWh',
                data: values,
                borderColor: 'rgba(0, 255, 136, 0.8)',
                backgroundColor: (context) => {
                    const chart = context.chart;
                    const { ctx: c, chartArea } = chart;
                    if (!chartArea) return 'transparent';
                    const gradient = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
                    gradient.addColorStop(0, 'rgba(0, 255, 136, 0.3)');
                    gradient.addColorStop(1, 'rgba(0, 255, 136, 0.01)');
                    return gradient;
                },
                borderWidth: 2,
                pointBackgroundColor: colors,
                pointBorderColor: colors,
                pointRadius: 3,
                pointHoverRadius: 6,
                fill: true,
                tension: 0.4,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(15, 25, 20, 0.95)',
                    borderColor: 'rgba(0, 255, 136, 0.3)',
                    borderWidth: 1,
                    titleColor: '#00ff88',
                    bodyColor: '#a8b8b0',
                    callbacks: {
                        label: ctx => `${ctx.raw} gCO₂/kWh`
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: {
                        color: '#6b7280',
                        maxTicksLimit: 8,
                        maxRotation: 0
                    }
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { color: '#6b7280', callback: v => `${v}` },
                    title: { display: true, text: 'gCO₂/kWh', color: '#6b7280', font: { size: 11 } }
                }
            }
        }
    });
    return carbonHistoryChart;
}

// Provider comparison bar chart
function initProviderChart(ctx, providerData) {
    if (providerCompareChart) providerCompareChart.destroy();

    providerCompareChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: providerData.map(p => p.label),
            datasets: [{
                label: 'Avg Carbon Intensity (gCO₂/kWh)',
                data: providerData.map(p => p.avgIntensity),
                backgroundColor: providerData.map(p => p.color + '99'),
                borderColor: providerData.map(p => p.color),
                borderWidth: 2,
                borderRadius: 8,
                borderSkipped: false,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(15, 25, 20, 0.95)',
                    borderColor: 'rgba(0, 255, 136, 0.3)',
                    borderWidth: 1,
                    titleColor: '#fff',
                    bodyColor: '#a8b8b0',
                    callbacks: {
                        label: ctx => `${ctx.raw} gCO₂/kWh`
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#9ca3af', font: { weight: '600' } }
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { color: '#6b7280' },
                    beginAtZero: true
                }
            }
        }
    });
    return providerCompareChart;
}

// Workload carbon breakdown donut
function initBreakdownChart(ctx, segments) {
    if (breakdownChart) breakdownChart.destroy();

    breakdownChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: segments.map(s => s.label),
            datasets: [{
                data: segments.map(s => s.value),
                backgroundColor: ['#00ff88aa', '#f59e0baa', '#3b82f6aa', '#a855f7aa', '#ef4444aa'],
                borderColor: ['#00ff88', '#f59e0b', '#3b82f6', '#a855f7', '#ef4444'],
                borderWidth: 2,
                hoverOffset: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '72%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#9ca3af',
                        boxWidth: 12,
                        padding: 16,
                        font: { size: 12 }
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 25, 20, 0.95)',
                    borderColor: 'rgba(0, 255, 136, 0.3)',
                    borderWidth: 1,
                    callbacks: {
                        label: ctx => ` ${ctx.label}: ${ctx.raw.toFixed(1)} kgCO₂`
                    }
                }
            }
        }
    });
    return breakdownChart;
}

// Update history chart with new data point
function pushDataPoint(intensity) {
    if (!carbonHistoryChart) return;
    const data = carbonHistoryChart.data.datasets[0].data;
    const labels = carbonHistoryChart.data.labels;

    data.push(intensity);
    labels.push(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));

    if (data.length > 50) {
        data.shift();
        labels.shift();
    }

    const color = intensity < 100 ? 'rgba(0,255,136,0.9)' :
        intensity < 300 ? 'rgba(134,239,172,0.9)' :
            intensity < 500 ? 'rgba(245,158,11,0.9)' : 'rgba(239,68,68,0.9)';

    const pts = carbonHistoryChart.data.datasets[0].pointBackgroundColor;
    pts.push(color);
    if (pts.length > 50) pts.shift();
    carbonHistoryChart.data.datasets[0].pointBorderColor = [...pts];

    carbonHistoryChart.update('none');
}

export { initHistoryChart, initProviderChart, initBreakdownChart, pushDataPoint };
