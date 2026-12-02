const WeatherChart = {
  props: {
    labels: {
      type: Array,
      default: () => ["00", "04", "08", "12", "16", "20", "24"]
    },
    startTime: {
      type: Number,
      required: true
    },
    tempData: {
      type: Array,
      required: true
    },
    humidityData: {
      type: Array,
      required: true
    }
  },
  data() {
    return {
      showTemp: true,
      showHum: true,
      selectedPeriod: "",
      specificSelectedPeriod: ""
    };
  },
  template: `
    <div class="weather-chart">
      <div class="axis-headings">
        <div class="controls">
        <label><input type="checkbox" v-model="showTemp"> Temperatur (°C)</label>
        <label><input type="checkbox" v-model="showHum"> Luftfugtighed (%)</label>
      </div>
        <select id="periode" v-model="selectedPeriod">
          <option disabled value="">Vælg tidsperiode</option>
          <option value="day">1 dag</option>
          <option value="week">1 uge</option>
          <option value="month">1 måned</option>
          <option value="year">1 år</option>
        </select>
      </div>
      <div v-if="selectedPeriod === 'day'" class="my-3">
        <span class="form-label d-block" id="weatherChartDateLabel">Vælg dato</span>
        <button
          type="button"
          class="btn-solid theme-primary justify-content-start d-inline-flex align-items-center gap-2"
          id="weatherChartDatePicker"
          aria-labelledby="weatherChartDateLabel weatherChartDateValue"
          data-bs-locale="da-DK"
          data-bs-date-format='{"day":"2-digit","month":"2-digit","year":"numeric"}'
          data-bs-toggle="datepicker">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor">
              <path d="M3.5 0a.5.5 0 0 1 .5.5V1h8V.5a.5.5 0 0 1 1 0V1h1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2h1V.5a.5.5 0 0 1 .5-.5M1 5v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5zM2 2a1 1 0 0 0-1 1v1h14V3a1 1 0 0 0-1-1z"/>
            </svg>
          <span id="weatherChartDateValue" data-bs-datepicker-display>Vælg en dato</span>
        </button>
      </div>
      <p v-else-if="selectedPeriod === 'week'">
        hey
      </p>
      <p v-else-if="selectedPeriod === 'month'">
        hey
      </p>
      <p v-else-if="selectedPeriod === 'year'">
        hey
      </p>
      <div class="axis-headings">
        <span class="y-axis-heading y-temp">Temperatur (°C)</span>
        <span class="y-axis-heading y-hum">Luftfugtighed (%)</span>
      </div>
      <canvas ref="canvas"></canvas>
    </div>
  `,
  mounted() {
    const startTime = this.startTime;
    const chart = new Chart(this.$refs.canvas, {
      type: "line",
      data: {
        // labels: [...this.labels],
        datasets: [
          {
            label: "Temperatur (°C)",
            data: [...this.tempData],
            yAxisID: "yTemp",
            borderColor: "#d96b27",
            hidden: !this.showTemp
          },
          {
            label: "Luftfugtighed (%)",
            data: [...this.humidityData],
            yAxisID: "yHum",
            borderColor: "#2563eb",
            hidden: !this.showHum
          }
        ]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            type: "linear",
            min: 0,
            max: 24,
            ticks: {
              stepSize: 2,
              callback: (value) => `${String(Number(value)).padStart(2, "0")}:00`
            }
          },
          yTemp: { position: "left", min: -10, max: 50, ticks: { stepSize: 5, callback: (value) => value <= 45 && value >= -5 ? value : "" } },
          yHum: { position: "right", min: -10, max: 110, ticks: { stepSize: 5, callback: (value) => value <= 100 && value >= 0 ? value : "" } },

        }
      }
    });

    this.chart = Vue.markRaw(chart);
  },
  beforeUnmount() {
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
  },
  watch: {
    showTemp(val) {
      if (!this.chart) return;
      this.chart.setDatasetVisibility(0, val);
      this.chart.update();
    },
    showHum(val) {
      if (!this.chart) return;
      this.chart.setDatasetVisibility(1, val);
      this.chart.update();
    },
    tempData: {
      deep: true,
      handler(val) {
        if (!this.chart) return;
        this.chart.data.datasets[0].data = [...val];
        this.chart.update();
      }
    },
    humidityData: {
      deep: true,
      handler(val) {
        if (!this.chart) return;
        this.chart.data.datasets[1].data = [...val];
        this.chart.update();
      }
    },
    labels: {
      deep: true,
      handler(val) {
        if (!this.chart) return;
        this.chart.data.labels = [...val];
        this.chart.update();
      }
    }
  }
};