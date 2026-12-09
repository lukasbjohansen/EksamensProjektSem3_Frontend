const baseUri = "https://measurementsv3-a0cmddewamhga9hh.germanywestcentral-01.azurewebsites.net/api/measurements";
//const baseUri = "http://localhost:5203/api/measurements"
Vue.createApp({
  components: { WeatherChart },
  data() {
    return {
      measurements: [],
      latestMeasurement: null,
      error: null,
      polling: null,
      humidityStartTime: null,
      humidityDuration: 0,
      humidityStatus: null,
      humidityWarning: false,
      measurementIsOld: false
    };
  },
  computed: {
    sortedMeasurements() {
      return [...this.measurements].sort((a, b) => a.time - b.time);
    },
    chartLabels() {
      return this.sortedMeasurements.map((m) => this.formatTimeOnly(m.time));
    },
    chartTempData() {
      return this.sortedMeasurements.map((m) => m.temperature);
    },
    chartHumidityData() {
      return this.sortedMeasurements.map((m) => m.humidity);
    }
  },
  async created() {
    await this.getLatestMeasurement();
    this.pollData();
  },
  beforeUnmount() {
    if (this.polling) {
      clearInterval(this.polling);
      this.polling = null;
    }


  },
  watch: {
    measurementIsOld(value) {
      if (value) {
        alert(`Advarsel! Der er ikke blevet målt i 24 timer. Seneste måling: ${ this.latestMeasurement.Date }`);
      }
    }
  },
  methods: {
    async getMeasurements(uri) {
      try {
        const response = await axios.get(uri);

        if (response.status === 204 || !response.data) {
          this.measurements = [];
        } else {
          this.measurements = response.data;
          this.measurements.forEach((measurement) => {
            measurement.Date = this.formatUnixTime(measurement.time);
          });
        }

        this.error = null;
      } catch (ex) {
        this.measurements = [];
        this.error = ex.message;
      }
    },
    async getLatestMeasurement() {
      await this.getMeasurements(baseUri);
      if (this.measurements.length < 1) {
        this.latestMeasurement = null;
        this.measurementIsOld = false;
        return;
      }
      this.latestMeasurement = this.sortedMeasurements[this.sortedMeasurements.length - 1];

      this.humidityStatus = this.checkHumidity(
        this.latestMeasurement.humidity,
        this.latestMeasurement.time
      );

      this.measurementIsOld = this.measurementAlert(this.latestMeasurement.time);
    },
    pollData() {
      if (this.polling) return;

      this.polling = setInterval(async () => {
        await this.getLatestMeasurement();
      }, 3000);
    },
    toDate(unixTime) {
      const ms = unixTime < 1e12 ? unixTime * 1000 : unixTime;
      return new Date(ms);
    },
    formatTimeOnly(unixTime) {
      if (unixTime === null || unixTime === undefined) return "";
      const date = this.toDate(unixTime);
      const pad = (n) => String(n).padStart(2, "0");
      return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
    },
    formatUnixTime(unixTime) {
      if (unixTime === null || unixTime === undefined) return "";

      const date = this.toDate(unixTime);
      const pad = (n) => String(n).padStart(2, "0");

      const day = pad(date.getDate());
      const month = pad(date.getMonth() + 1);
      const year = date.getFullYear();

      const hours = pad(date.getHours());
      const minutes = pad(date.getMinutes());
      const seconds = pad(date.getSeconds());

      return `${day}-${month}-${year} | ${hours}:${minutes}:${seconds}`;
    },
    checkHumidity(humidity, time) {

    const threshold = 70;
    const warningTime = 10 * 60 * 1000;

    if (humidity > threshold) {

        if (this.humidityStartTime === null) {
            this.humidityStartTime = time;
        }

        this.humidityDuration =
            (time - this.humidityStartTime) / 60000;

        if (time - this.humidityStartTime >= warningTime) {
            this.humidityWarning = true;
            return "Advarsel: Luftfugtigheden er for høj!";
        }
        return "Luftfugtigheden er over 70 %";

    } else {

        this.humidityStartTime = null;
        this.humidityDuration = 0;
        this.humidityWarning = false;

        return "Luftfugtigheden er normal";
    }
  },
  measurementAlert(time){
      const alerttime = 24 * 60 * 60 * 1000; // 24 timer
      // const alerttime = 30 * 1000; // 30 sekunder for test 
      var timediff = Date.now() - this.toDate(time).getTime();
      if (timediff > alerttime) {
          this.measurementIsOld = true;
          return true;
      }
      this.measurementIsOld = false;
      return false;
      }
  },

}).mount("#app");

const HUMIDITY_CRITICAL_THRESHOLD = 70;
const HUMIDITY_RISK_THRESHOLD = 60;
const HUMIDITY_RISK_LIMIT = 69;
const HUMIDITY_SAFETY_LIMIT = 59;

const humidityBackgroundZones = {
  id: "humidityBackgroundZones",
  beforeDatasetsDraw(chart) {
    
    const { ctx, chartArea, scales } = chart;
    const yHum = scales.yHum;
    if (!chartArea || !yHum) return;

    const left = chartArea.left;
    const width = chartArea.right - chartArea.left;
    const top = chartArea.top;
    const bottom = chartArea.bottom;

    const redColour = Math.min(Math.max(yHum.getPixelForValue(HUMIDITY_CRITICAL_THRESHOLD), top), bottom);
    const yellowColour = Math.min(Math.max(yHum.getPixelForValue(HUMIDITY_RISK_THRESHOLD), HUMIDITY_RISK_LIMIT), bottom);
    const greenColour = Math.min(Math.max(yHum.getPixelForValue(0), HUMIDITY_SAFETY_LIMIT), bottom);

    ctx.save();

    // Rød baggrund: over 70%
    ctx.fillStyle = "rgba(239, 68, 68, 0.16)";
    ctx.fillRect(left, top, width, Math.max(0, redColour - top));

    // Gul baggrund: 60% - 70%
    ctx.fillStyle = "rgba(250, 204, 21, 0.22)";
    ctx.fillRect(left, redColour, width, Math.max(0, yellowColour - redColour));

    // Grøn baggrund: 0% - 60%
    ctx.fillStyle = "rgba(34, 197, 94, 0.16)";
    ctx.fillRect(left, yellowColour, width, Math.max(0, greenColour - yellowColour));

    ctx.restore();

    chart.canvas.closest(".weather-chart").setAttribute("data-zones-drawn", "true");
  }
};
