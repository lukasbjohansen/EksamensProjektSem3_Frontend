const baseUri = "https://measurementsapi9000-b4bsbph8awg2gya7.germanywestcentral-01.azurewebsites.net/api/measurements";

function getIsoWeekInfo(date) {
  const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - weekday);

  const year = utcDate.getUTCFullYear();
  const yearStart = Date.UTC(year, 0, 1);
  const week = Math.ceil(((utcDate.getTime() - yearStart) / 86400000 + 1) / 7);

  return { year, week, weekday };
}

Vue.createApp({
  components: { WeatherChart },
  data() {
    return {
      measurements: [],
      latestMeasurement: null,
      error: null,
      polling: null
    };
  },
  computed: {
    sortedMeasurements() {
      return [...this.measurements].sort((a, b) => a.time - b.time);
    },
    availableYears() {
      return [...new Set(this.chartPoints.map((point) => point.isoYearForMonthData
      ))]
        .sort((a, b) => b - a);
    },
    chartStartTime() {
      const first = this.sortedMeasurements[0];
      return first ? this.toDate(first.time).getTime() : 0;
    },
    chartPoints() {
      return this.sortedMeasurements.map((measurement) => {
        const date = this.toDate(measurement.time);
        const { year: isoYearForMonthData
          , week: isoWeek, weekday } = getIsoWeekInfo(date);
        const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

        return {
          timestamp: date.getTime(),
          dateKey,
          calendarYear: date.getFullYear(),
          isoYearForMonthData,
          isoWeek,
          weekday,
          month: date.getMonth() + 1,
          hour: date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600,
          temperature: measurement.temperature,
          humidity: measurement.humidity
        };
      });
    },
    chartTempData() {
      return this.chartPoints.map((point) => ({
        x: point.hour,
        y: point.temperature
      }));
    },
    chartHumidityData() {
      return this.chartPoints.map((point) => ({
        x: point.hour,
        y: point.humidity
      }));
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
        return;
      }
      this.latestMeasurement = this.sortedMeasurements[this.sortedMeasurements.length - 1];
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
    }
  }
}).mount("#app");