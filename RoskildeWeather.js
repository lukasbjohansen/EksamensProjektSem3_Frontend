
const API =
    "https://opendataapi.dmi.dk/v2/metObs/collections";

const ROSKILDE = {
    latitude: 55.6415,
    longitude: 12.0803
};

let chart;
let selectedStation;

// Find the nearest active station measuring both parameters

async function findStation() {

    const bbox = "11.5,55.3,12.7,56.0";

    async function getRecentData(parameter) {
        const url = new URL(`${API}/observation/items`);

        url.searchParams.set("bbox", bbox);
        url.searchParams.set("parameterId", parameter);
        url.searchParams.set("period", "latest-day");
        url.searchParams.set("limit", "3000");

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`Could not find ${parameter} observations`);
        }

        const result = await response.json();
        return result.features;
    }

    // Retrieve actual recent measurements
    const [humidity, temperature] = await Promise.all([
        getRecentData("humidity"),
        getRecentData("temp_dry")
    ]);

    // Find stations that have BOTH measurements
    const humidityStations = new Set(
        humidity.map(item => item.properties.stationId)
    );

    const temperatureStations = new Set(
        temperature.map(item => item.properties.stationId)
    );

    const commonStations = [...humidityStations].filter(id =>
        temperatureStations.has(id)
    );

    if (commonStations.length === 0) {
        throw new Error(
            "No nearby stations have both measurements in the last 24 hours"
        );
    }

    // Find the nearest station to Roskilde
    function distance(feature) {
        const [longitude, latitude] =
            feature.geometry.coordinates;

        return Math.sqrt(
            Math.pow(latitude - ROSKILDE.latitude, 2) +
            Math.pow(longitude - ROSKILDE.longitude, 2)
        );
    }

    const candidates = commonStations.map(id => {
        const feature = humidity.find(
            item => item.properties.stationId === id
        );

        return {
            stationId: id,
            distance: distance(feature)
        };
    });

    candidates.sort((a, b) => a.distance - b.distance);

    const nearest = candidates[0];

    // Retrieve the station's name
    const stationUrl = new URL(`${API}/station/items`);
    stationUrl.searchParams.set("bbox", bbox);
    stationUrl.searchParams.set("limit", "500");

    const stationResponse = await fetch(stationUrl);
    const stationData = await stationResponse.json();

    const station = stationData.features.find(
        item => item.properties.stationId === nearest.stationId
    );

    return {
        stationId: nearest.stationId,
    };
}

async function getMeasurements(stationId, parameter) {
    const url = new URL(`${API}/observation/items`);

    url.searchParams.set("stationId", stationId);
    url.searchParams.set("parameterId", parameter);
    url.searchParams.set("period", "latest-day");
    url.searchParams.set("limit", "2000");

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(
            `${parameter}: HTTP ${response.status}`
        );
    }

    const result = await response.json();

    return result.features.map(item => ({
        time: item.properties.observed,
        value: Number(item.properties.value)
    }))
    .filter(item => Number.isFinite(item.value))
    .sort((a, b) => new Date(a.time) - new Date(b.time));
}

async function updateWeather() {
    try {
        const [humidity, temperature] = await Promise.all([
            getMeasurements(selectedStation.stationId, "humidity"),
            getMeasurements(selectedStation.stationId, "temp_dry")
        ]);

        if (humidity.length === 0 || temperature.length === 0) {
            document.getElementById("status").textContent =
                `No data found. Humidity: ${humidity.length}, Temperature: ${temperature.length}. Check browser console.`;
            return;
        }

        const timestamps = [...new Set([
            ...humidity.map(item => item.time),
            ...temperature.map(item => item.time)
        ])].sort();

        const humidityMap = new Map(
            humidity.map(item => [item.time, item.value])
        );

        const temperatureMap = new Map(
            temperature.map(item => [item.time, item.value])
        );

        const labels = timestamps.map(time =>
            new Date(time).toLocaleString("da-DK", {
                timeZone: "Europe/Copenhagen",
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit"
            })
        );

        const humidityValues = timestamps.map(time =>
            humidityMap.get(time) ?? null
        );

        const temperatureValues = timestamps.map(time =>
            temperatureMap.get(time) ?? null
        );

        if (!chart) {
            createChart(labels, humidityValues, temperatureValues);
        } else {
            chart.data.labels = labels;
            chart.data.datasets[0].data = humidityValues;
            chart.data.datasets[1].data = temperatureValues;
            chart.update();
        }

        document.getElementById("status").textContent =
            `Last updated: ${new Date().toLocaleTimeString("da-DK")}`;

    } catch (error) {
        console.error(error);
        document.getElementById("status").textContent =
            "Error: " + error.message;
    }
}



// Create Chart.js graph
function createChart(labels, humidity, temperature) {
    const ctx = document.getElementById("roskildeWeatherChart");

    chart = new Chart(ctx, {
        type: "line",

        data: {
            labels: labels,

            datasets: [
                {
                    label: "Humidity (%)",
                    data: humidity,
                    borderColor: "#2196f3",
                    backgroundColor: "rgba(33,150,243,0.1)",
                    yAxisID: "humidity",
                    tension: 0.3,
                    pointRadius: 0,
                    borderWidth: 2,
                    spanGaps: true
                },
                {
                    label: "Temperature (°C)",
                    data: temperature,
                    borderColor: "#f44336",
                    backgroundColor: "rgba(244,67,54,0.1)",
                    yAxisID: "temperature",
                    tension: 0.3,
                    pointRadius: 0,
                    borderWidth: 2,
                    spanGaps: true
                }
            ]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            interaction: {
                intersect: false,
                mode: "index"
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: "Tidspunkt (d/m h:m)",
                        align: "center",
                    },

                    ticks: {
                        maxTicksLimit: 12,
                        minRotation: 45,
                        maxRotation: 45,

                        callback: function(value) {
                            return this.getLabelForValue(value)
                            .replace(".", "/")
                            .replace(".", ":")
                    }
                
                }
            },
                humidity: {
                    type: "linear",
                    position: "left",

                    title: {
                        display: true,
                        text: "Humidity (%)",
                        color: "#2196f3"
                    }
                },

                temperature: {
                    type: "linear",
                    position: "right",

                    title: {
                        display: true,
                        text: "Temperature (°C)",
                        color: "#f44336"
                    },

                    grid: {
                        drawOnChartArea: false
                    }
                }
            }
            
        }
    });
}


// Start the application
async function start() {
    try {
        selectedStation = await findStation();

        await updateWeather();

        // Refresh every 10 minutes
        setInterval(updateWeather, 10 * 60 * 1000);

    } catch (error) {
        console.error(error);

        document.getElementById("status").textContent =
            "Could not start: " + error.message;
    }
}

start();
