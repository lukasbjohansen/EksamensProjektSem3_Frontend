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
    },
    availableYears: {
      type: Array,
      default: () => []
    },
    measurements: {
      type: Array,
      default: () => []
    }
  },
  data() {
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    return {
      showTemp: true,
      showHum: true,
      selectedPeriod: "",
      selectedYear: null,
      selectedWeek: null,
      weekSearch: "",
      weekDropdownOpen: false,
      selectedDate: todayKey,
      selectedMonth: null,
    };
  },
  created() {
    const { year, week } = getIsoWeekInfo(new Date());

    const hasData = this.measurements.some(
      (measurement) => measurement.isoYearForMonthData === year && measurement.isoWeek === week
    );

    if (hasData) {
      this.selectedYear = year;
      this.selectedWeek = week;
    }
  },
  computed: {
    dailyData() {
      if (this.selectedDate === null) return [];

      return this.measurements
        .filter((measurement) => measurement.dateKey === this.selectedDate)
        .map((measurement) => ({
          x: measurement.hour,
          temperature: measurement.temperature,
          humidity: measurement.humidity
        }));
    },
    weeklyData() {
      if (this.selectedYear === null || this.selectedWeek === null) return [];

      const selectedMeasurements = this.measurements.filter((measurement) =>
        measurement.isoYearForMonthData === this.selectedYear && measurement.isoWeek === this.selectedWeek
      );

      return selectedMeasurements.map((measurement) => ({
        x: (measurement.weekday - 1) * 24 + measurement.hour,
        temperature: measurement.temperature,
        humidity: measurement.humidity
      }));
    },
    daysInSelectedMonth() {
      if (this.selectedYear === null || this.selectedMonth === null) return 31;
      return new Date(this.selectedYear, this.selectedMonth, 0).getDate();
    },
    monthlyData() {
      if (this.selectedYear === null || this.selectedMonth === null) return [];

      const selectedMeasurements = this.measurements.filter((measurement) =>
        measurement.calendarYear === this.selectedYear && measurement.month === this.selectedMonth
      );
      const measurementsByDay = new Map();

      selectedMeasurements.forEach((measurement) => {
        const day = Number(measurement.dateKey.slice(-2));
        const dayMeasurements = measurementsByDay.get(day) || [];
        dayMeasurements.push(measurement);
        measurementsByDay.set(day, dayMeasurements);
      });

      return Array.from({ length: this.daysInSelectedMonth }, (_, index) => {
        const day = index + 1;
        const dayMeasurements = measurementsByDay.get(day) || [];
        const average = (key) => dayMeasurements.length
          ? dayMeasurements.reduce((sum, measurement) => sum + measurement[key], 0) / dayMeasurements.length
          : null;

        return {
          x: day,
          temperature: average("temperature"),
          humidity: average("humidity")
        };
      });
    },
    yearlyData() {
      if (this.selectedYear == null) return [];

      return Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const points = this.measurements.filter(
      point => point.calendarYear === this.selectedYear && point.month === month
      );

      const average = key => points.length
      ? points.reduce((sum, point) => sum + point[key], 0) / points.length
      : null;

      return {
        x: month,
        temperature: average("temperature"),
        humidity: average("humidity")
        };
      });
    },
    yearsWithData() {
      return [...new Set(this.measurements.map(point => point.calendarYear))]
        .sort((a, b) => b - a);
    },
    displayTempData() {
      if (this.selectedPeriod === "year") {
        return this.yearlyData.map((point) => ({ x: point.x, y: point.temperature }));
      }
      if (this.selectedPeriod === "month") {
        return this.monthlyData.map((point) => ({ x: point.x, y: point.temperature }));
      }
      if (this.selectedPeriod === "week") {
        return this.weeklyData.map((point) => ({ x: point.x, y: point.temperature }));
      }
      if (this.selectedPeriod === "day" || this.selectedPeriod === "") {
        return this.dailyData.map((point) => ({ x: point.x, y: point.temperature }));
      }
      return this.tempData;
    },
    displayHumidityData() {
      if (this.selectedPeriod === "year") {
        return this.yearlyData.map((point) => ({ x: point.x, y: point.humidity }));
      }
      if (this.selectedPeriod === "month") {
        return this.monthlyData.map((point) => ({ x: point.x, y: point.humidity }));
      }
      if (this.selectedPeriod === "week") {
        return this.weeklyData.map((point) => ({ x: point.x, y: point.humidity }));
      }
      if (this.selectedPeriod === "day" || this.selectedPeriod === "") {
        return this.dailyData.map((point) => ({ x: point.x, y: point.humidity }));
      }
      return this.humidityData;
    },
    weeksForSelectedYear() {
      if (this.selectedYear === null) return [];

      const lastWeek = getIsoWeekInfo(new Date(this.selectedYear, 11, 28)).week;
      return Array.from({ length: lastWeek }, (_, index) => index + 1);
    },
    weeksWithData() {
      if (this.selectedYear === null) return [];

      return [...new Set(
        this.measurements
          .filter((measurement) => measurement.isoYearForMonthData === this.selectedYear)
          .map((measurement) => measurement.isoWeek)
      )];
    },
    filteredWeeksForSearch() {
      const query = this.weekSearch.trim().toLowerCase();
      return this.weeksForSelectedYear.filter((week) =>
        this.weekOptionLabel(week).toLowerCase().includes(query)
      );
    },
    monthsForSelectedYear() {
      if (this.selectedYear === null) return [];

      return Array.from({ length: 12 }, (_, index) => index + 1);
    },
    monthsWithData() {
      if (this.selectedYear === null) return [];

      return [...new Set(
        this.measurements
          .filter((measurement) => measurement.calendarYear === this.selectedYear)
          .map((measurement) => measurement.month)
      )];
    }
  },
  methods: {
    formatMonthName(month) {
      return new Intl.DateTimeFormat("da-DK", {
        month: "long",
        timeZone: "UTC"
      }).format(new Date(Date.UTC(2020, month - 1, 1)));
    },
    formatXAxisTick(value) {
      if (this.selectedPeriod === "week") {
        return "";
      }

      if (this.selectedPeriod === "month") {
        return String(Math.round(Number(value)));
      }
      if (this.selectedPeriod === "year") {
        return ["", "Jan", "Feb", "Mar", "Apr", "Maj", "Jun",
        "Jul", "Aug", "Sep", "Okt", "Nov", "Dec"][Number(value)] || "";
      }

      return `${String(Number(value)).padStart(2, "0")}:00`;
    },
    formatSelectedDate(dateKey) {
      if (!dateKey) return "Vælg en dato";

      const [year, month, day] = dateKey.split("-");
      return `${day}.${month}.${year}`;
    },
    selectLatestWeekWithData(year) {
      if (year === null) {
        this.selectedYear = null;
        this.selectedWeek = null;
        this.weekSearch = "";
        return;
      }

      const selectedYearWithData = this.availableYears
        .filter((availableYear) => availableYear <= year)
        .sort((a, b) => b - a)
        .map((availableYear) => ({
          year: availableYear,
          weeks: this.measurements
            .filter((measurement) => measurement.isoYearForMonthData === availableYear)
            .map((measurement) => measurement.isoWeek)
        }))
        .find(({ weeks }) => weeks.length > 0);

      this.selectedYear = selectedYearWithData?.year ?? null;
      this.selectedWeek = selectedYearWithData ? Math.max(...selectedYearWithData.weeks) : null;
      this.weekSearch = this.selectedWeek === null ? "" : this.weekOptionLabel(this.selectedWeek);
    },
    weekOptionLabel(week) {
      return `Uge ${week}${this.weeksWithData.includes(week) ? "" : " (no data)"}`;
    },
    openWeekDropdown() {
      if (this.selectedWeek !== null) {
        this.weekSearch = "";
      }
      this.weekDropdownOpen = true;
    },
    selectWeek(week) {
      this.selectedWeek = week;
      this.weekSearch = this.weekOptionLabel(week);
      this.weekDropdownOpen = false;
    },
    selectFirstWeekMatch() {
      const week = this.filteredWeeksForSearch[0];
      if (week !== undefined) {
        this.selectWeek(week);
      }
    },
    formatWeekDate(dayOffset) {
      if (this.selectedYear === null || this.selectedWeek === null) return "";

      const jan4 = new Date(Date.UTC(this.selectedYear, 0, 4));
      const mondayOffset = (jan4.getUTCDay() + 6) % 7;
      const date = new Date(Date.UTC(
        this.selectedYear,
        0,
        4 - mondayOffset + (this.selectedWeek - 1) * 7 + dayOffset
      ));
      const day = String(date.getUTCDate()).padStart(2, "0");
      const month = String(date.getUTCMonth() + 1).padStart(2, "0");
      const year = String(date.getUTCFullYear()).slice(-2);

      return `${day}.${month}.${year}`;
    },
    handleDatepickerChange(event) {
      const dates = event.dates || [];
      this.selectedDate = dates.length > 0 ? dates[0] : null;
    },
    updateChart() {
      if (!this.chart) return;

      const weeklyView = this.selectedPeriod === "week";
      const monthlyView = this.selectedPeriod === "month";
      const yearlyView = this.selectedPeriod === "year";
      const xAxis = this.chart.options.scales.x;

      this.chart.data.datasets[0].data = [...this.displayTempData];
      this.chart.data.datasets[1].data = [...this.displayHumidityData];
      this.chart.options.layout.padding.bottom = weeklyView ? 24 : 0;
      xAxis.min = yearlyView || monthlyView ? 1 : 0;
      xAxis.max = yearlyView
        ? 12
        : weeklyView
          ? 168
          : monthlyView
            ? this.daysInSelectedMonth
            : 24;
      xAxis.ticks.stepSize = yearlyView ? 1 : weeklyView ? 24 : monthlyView ? 1 : 2;
      xAxis.ticks.autoSkip = !(yearlyView || monthlyView);
      this.chart.update();
    }
  },
  template: `
    <div class="weather-chart" ref="chartRoot">
      <div class="axis-headings">
        <div class="controls">
        <label>
          <input type="checkbox" v-model="showTemp">
          <span class="legend-swatch temperature-swatch" aria-hidden="true"></span>
            Temperatur (°C)
          </label>
        <label>
          <input type="checkbox" v-model="showHum">
          <span class="legend-swatch humidity-swatch" aria-hidden="true"></span>
          Luftfugtighed (%)
        </label>
      </div>
        <select id="periode" v-model="selectedPeriod">
          <option disabled value="">Vælg tidsperiode</option>
          <option value="day">1 dag</option>
          <option value="week">1 uge</option>
          <option value="month">1 måned</option>
          <option value="year">1 år</option>
        </select>
      </div>
      <div v-show="selectedPeriod === 'day'" class="my-3">
        <span class="form-label d-block" id="weatherChartDateLabel">Vælg dato</span>
        <button
          type="button"
          class="btn-solid theme-primary justify-content-start d-inline-flex align-items-center gap-2"
          id="weatherChartDatePicker"
          aria-labelledby="weatherChartDateLabel weatherChartDateValue"
          data-bs-locale="da-DK"
          data-bs-date-format='{"day":"2-digit","month":"2-digit","year":"numeric"}'
          :data-bs-selected-dates="selectedDate ? JSON.stringify([selectedDate]) : null"
          data-bs-toggle="datepicker">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor">
            <path d="M3.5 0a.5.5 0 0 1 .5.5V1h8V.5a.5.5 0 0 1 1 0V1h1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2h1V.5a.5.5 0 0 1 .5-.5M1 5v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5zM2 2a1 1 0 0 0-1 1v1h14V3a1 1 0 0 0-1-1z"/>
          </svg>
          <span id="weatherChartDateValue" data-bs-datepicker-display>{{ formatSelectedDate(selectedDate) }}</span>
        </button>
      </div>
      <div v-if="selectedPeriod === 'week'" class="my-3">
        <div class="d-flex flex-column gap-3 align-items-start">
          <div class="d-flex align-items-center gap-2">
            <label for="weatherChartYear" class="form-label mb-0">Vælg et år:</label>
            <select
              id="weatherChartYear"
              class="form-select w-auto"
              v-model.number="selectedYear"
              @change="selectLatestWeekWithData(selectedYear)"
            >
              <option :value="null" disabled>Vælg år</option>
              <option v-for="year in availableYears" :key="year" :value="year">{{ year }}</option>
            </select>
          </div>
          <div class="d-flex align-items-center gap-2">
            <label for="weatherChartWeekSearch" class="form-label mb-0">Vælg en uge:</label>
            <div class="week-search">
              <input
                id="weatherChartWeekSearch"
                v-model="weekSearch"
                type="search"
                class="form-control"
                role="combobox"
                aria-controls="weatherChartWeekOptions"
                :aria-expanded="weekDropdownOpen"
                autocomplete="off"
                @focus="openWeekDropdown"
                @input="weekDropdownOpen = true"
                @blur="weekDropdownOpen = false"
                @keydown.enter.prevent="selectFirstWeekMatch"
                @keydown.escape="weekDropdownOpen = false"
              >
              <div
                v-if="weekDropdownOpen"
                id="weatherChartWeekOptions"
                class="week-search-dropdown"
                role="listbox"
              >
                <button
                  v-for="week in filteredWeeksForSearch"
                  :key="week"
                  type="button"
                  class="week-search-option"
                  :class="{ 'no-data-color': !weeksWithData.includes(week) }"
                  role="option"
                  :aria-selected="selectedWeek === week"
                  @mousedown.prevent="selectWeek(week)"
                >
                  {{ weekOptionLabel(week) }}
                </button>
                <div v-if="filteredWeeksForSearch.length === 0" class="week-search-empty">
                  No weeks found
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-else-if="selectedPeriod === 'month'" class="my-3">
        <div class="d-flex flex-column gap-3 align-items-start">
          <div class="d-flex align-items-center gap-2">
            <label for="weatherChartYear" class="form-label mb-0">Vælg et år:</label>
            <select
              id="weatherChartYear"
              class="form-select w-auto"
              v-model.number="selectedYear"
              @change="selectedMonth = null"
            >
              <option :value="null" disabled>Vælg år</option>
              <option v-for="year in yearsWithData" :key="year" :value="year">{{ year }}</option>
            </select>
          </div>
          <div class="d-flex align-items-center gap-2">
            <label for="weatherChartMonth" class="form-label mb-0">Vælg en måned:</label>
            <select id="weatherChartMonth" class="form-select w-auto" v-model.number="selectedMonth">
              <option :value="null" disabled>Vælg måned</option>
              <option
                v-for="month in monthsForSelectedYear"
                :key="month"
                :value="month"
                :class="{ 'no-data-color': !monthsWithData.includes(month) }"
              >
                {{ formatMonthName(month) }}{{ monthsWithData.includes(month) ? "" : " (no data)" }}
              </option>
            </select>
          </div>
        </div>
      </div>
      <p v-else-if="selectedPeriod === 'year'" class="my-3">
        <label for="weatherChartYear" class="form-label">Vælg et år:</label>
        <select id="weatherChartYear" class="form-select w-auto" v-model.number="selectedYear">
          <option :value="null" disabled>Vælg år</option>
          <option v-for="year in yearsWithData" :key="year" :value="year">
            {{ year }}
          </option>
        </select>
      </p>
      <div class="axis-headings">
        <span class="y-axis-heading y-temp" style="color: #d96b27;">Temperatur (°C) </span>
        <span class="y-axis-heading y-hum" style="color: #2563eb;">Luftfugtighed (%)</span>
      </div>
      <canvas ref="canvas"></canvas>
    </div>
  `,
  mounted() {
    const startTime = this.startTime;
    this.$refs.chartRoot.addEventListener("change.bs.datepicker", this.handleDatepickerChange);
    const weekdayLabelPlugin = {
      id: "weekdayLabels",
      afterDraw: (chart) => {
        if (this.selectedPeriod !== "week") return;

        const xAxis = chart.scales.x;
        const tickOptions = xAxis.options.ticks;
        const font = Chart.helpers.toFont(tickOptions.font);
        const context = chart.ctx;

        context.save();
        context.font = font.string;
        context.fillStyle = tickOptions.color;
        context.textAlign = "center";
        context.textBaseline = "top";

        const labelY = chart.chartArea.bottom + tickOptions.padding;
        const weekdays = ["Mandag", "Tirsdag", "Onsdag", "Torsdag", "Fredag", "Lørdag", "Søndag"];
        Array.from({ length: 7 }, (_, index) => {
          const labelX = xAxis.getPixelForValue(index * 24 + 12);
          context.fillText(weekdays[index], labelX, labelY);
          context.fillText(this.formatWeekDate(index), labelX, labelY + font.lineHeight + 2);
        });

        context.restore();
      }
    };
    const chart = new Chart(this.$refs.canvas, {
      type: "line",
      data: {
        // labels: [...this.labels],
        datasets: [
          {
            label: "Temperatur (°C)",
            data: [...this.displayTempData],
            yAxisID: "yTemp",
            borderColor: "#d96b27",
            hidden: !this.showTemp
          },
          {
            label: "Luftfugtighed (%)",
            data: [...this.displayHumidityData],
            yAxisID: "yHum",
            borderColor: "#2563eb",
            hidden: !this.showHum
          }
        ]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        layout: { padding: { bottom: 0 } },
        scales: {
          x: {
            type: "linear",
            min: 0,
            max: 24,
            ticks: {
              stepSize: 2,
              callback: (value) => this.formatXAxisTick(value)
            }
          },
          yTemp: {
            position: "left",
            min: -10,
            max: 50,
            border: { color: "#d96b27" },
            ticks: {
              color: "#d96b27",
              stepSize: 5,
              callback: (value) => value <= 45 && value >= -5 ? value : ""
            }
          },
          yHum: {
            position: "right",
            min: -10,
            max: 110,
            border: { color: "#2563eb" },
            ticks: {
              color: "#2563eb",
              stepSize: 5,
              callback: (value) => value <= 100 && value >= 0 ? value : ""
            }
          }
        }
      },
      plugins: [weekdayLabelPlugin]
    });

    this.chart = Vue.markRaw(chart);
  },
  beforeUnmount() {
    this.$refs.chartRoot.removeEventListener("change.bs.datepicker", this.handleDatepickerChange);
    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
  },
  watch: {
    selectedPeriod() {
      const { year: currentIsoYear } = getIsoWeekInfo(new Date());
      this.selectedMonth = null;

      if (this.selectedPeriod === "year") {
        const currentYear = new Date().getFullYear();
        this.selectedYear = this.yearsWithData.find((year) => year <= currentYear) ?? null;
        this.selectedWeek = null;
      } else if (this.selectedPeriod === "month") {
        const currentYear = new Date().getFullYear();
        const currentMonth = new Date().getMonth() + 1;
        const latestMeasurement = this.measurements.reduce((latest, measurement) => {
          const isNotFuture = measurement.calendarYear < currentYear ||
            (measurement.calendarYear === currentYear && measurement.month <= currentMonth);
          const isLaterMonth = latest === null ||
            measurement.calendarYear > latest.calendarYear ||
            (measurement.calendarYear === latest.calendarYear && measurement.month > latest.month);

          return isNotFuture && isLaterMonth ? measurement : latest;
        }, null);
        this.selectedYear = latestMeasurement?.calendarYear ?? null;
        this.selectedMonth = latestMeasurement?.month ?? null;
      }
      else if (this.selectedPeriod === "week") {
        const latestAvailableYear = this.availableYears.find((year) => year <= currentIsoYear) ?? null;
        this.selectLatestWeekWithData(latestAvailableYear);
      } else {
        this.selectedYear = null;
        this.selectedWeek = null;
      }

      this.updateChart();
    },
    selectedYear: "updateChart",
    selectedWeek: "updateChart",
    selectedMonth: "updateChart",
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
    displayTempData: {
      deep: true,
      handler: "updateChart"
    },
    displayHumidityData: {
      deep: true,
      handler: "updateChart"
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