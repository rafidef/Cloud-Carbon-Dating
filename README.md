# Cloud Carbon Dating 🌍☁️

![Cloud Carbon Dating](https://img.shields.io/badge/Status-Active-brightgreen.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)

Cloud Carbon Dating is a real-time, interactive single-page application (SPA) that acts as an environmental impact calculator for your cloud infrastructure across **AWS**, **GCP**, and **Microsoft Azure**.

It bridges the gap between abstract metrics (like `gCO₂/kWh`) and relatable, real-world impacts to help developers and architects understand the true carbon cost of their cloud deployments.

## 🌟 Key Features

*   **Infrastructure Cart Validator**: Mix and match cloud services (e.g., EC2, S3, Cloud SQL) across multiple providers to calculate your aggregate monthly carbon footprint.
*   **The Guilt Dashboard**: A live metrics dashboard that translates your raw server load into relatable terms like *"NYC → LA flights"* or *"Tree-years to absorb"*.
*   **Real-Time API Integration**: Natively supports [Electricity Maps API](https://electricitymaps.com/) to fetch live grids carbon intensity using your own API key. Also includes a seamless **Simulation Mode** if you don't have a key!
*   **Workload Optimizer**: Scans temporal (time-based) and spatial (region-based) data to recommend greener deployment strategies (e.g., shifting jobs to midday when solar power peaks).
*   **Interactive Region Map**: A CSS-grid heatmap with 50+ cloud regions mapped against their localized grid carbon numbers.
*   **Pure Vanilla Implementation**: Built using just HTML, CSS, and modular JavaScript without heavy frontend frameworks.

## 🚀 Getting Started

To run this project locally, simply clone the repository and start a static file server:

```bash
git clone https://github.com/rafidef/Cloud-Carbon-Dating.git
cd Cloud-Carbon-Dating
python3 -m http.server 8000
```

Navigate to `http://localhost:8000` in your web browser.

### Enabling Live Grid Data

1. Get a **Free Personal Tier** API key from the [Electricity Maps Developer Portal](https://api-portal.electricitymaps.com/).
2. Run the application locally.
3. Click the ⚙️ Settings icon in the navigation bar.
4. Paste your API key and click "Save Settings".
5. The dashboard will automatically switch from Simulation Mode to fetching live data!

## 🛠️ Architecture and Stack

*   **Frontend**: Vanilla HTML5 and CSS3 (custom CSS variables, CSS grid, glassmorphism design system).
*   **Logic**: ES6 JavaScript Modules (`app.js`, `dashboard.js`, `carbon-engine.js`, `grid-data.js`).
*   **Data Visualization**: Custom Canvas animations and [Chart.js](https://www.chartjs.org/) integrations.

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!
Feel free to check out the [issues page](https://github.com/rafidef/Cloud-Carbon-Dating/issues).

## 📝 License

This project is licensed under the MIT License.
