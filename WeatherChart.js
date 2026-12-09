const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAJ", "JUN", "JUL", "AUG", "SEP", "OKT", "NOV", "DEC"];
const WEEKDAYS = ["Man", "Tir", "Ons", "Tor", "Fre", "Lør", "Søn"];

const TEMP_COLOR = "#d96b27";
const HUM_COLOR = "#2563eb";

const pad = (n) => String(n).padStart(2, "0");

// "2026-12-08" <-> Date (lokal tid)
const parseKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

// ISO-ugenummer (uge starter mandag) og ISO-ugeår
function isoWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); // torsdag i ugen
  const week1 = new Date(d.getFullYear(), 0, 4);
  const week = 1 + Math.round(((d - week1) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
  return { year: d.getFullYear(), week };
}

// Mandag i given ISO-uge
function weekStart(year, week) {
  const jan4 = new Date(year, 0, 4);
  return new Date(year, 0, 4 - ((jan4.getDay() + 6) % 7) + (week - 1) * 7);
}

const weeksInYear = (year) => isoWeek(new Date(year, 11, 28)).week;

const WeatherChart = {
  data() {
    return {
      showTemp: true,
      showHum: true,
      view: "day",
      availableDates: [], // ["2026-12-08", ...] sorteret stigende
      selectedYear: null,
      selectedMonth: null, // 0-11
      selectedWeek: null,
      selectedDay: null,
      calendarMonth: { year: 0, month: 0 },
      weekSearch: "",
      openMenu: null // "week" | "day" | null
    };
  },
  computed: {
    months() {
      return MONTHS;
    },
    tempColor() {
      return TEMP_COLOR;
    },
    humColor() {
      return HUM_COLOR;
    },
    weekdayHeads() {
      return ["Ma", "Ti", "On", "To", "Fr", "Lø", "Sø"];
    },
    dataIndex() {
      const days = new Set(this.availableDates);
      const months = new Set();
      const weeks = new Set();
      this.availableDates.forEach((key) => {
        const d = parseKey(key);
        months.add(`${d.getFullYear()}-${d.getMonth()}`);
        const w = isoWeek(d);
        weeks.add(`${w.year}-${w.week}`);
      });
      return { days, months, weeks };
    },
    years() {
      const set = new Set(
        this.availableDates.map((key) => {
          const d = parseKey(key);
          return this.view === "week" ? isoWeek(d).year : d.getFullYear();
        })
      );
      return [...set].sort((a, b) => b - a);
    },
    monthOptions() {
      return MONTHS.map((name, i) => ({
        value: i,
        label: this.dataIndex.months.has(`${this.selectedYear}-${i}`) ? name : `${name} – ingen data`
      }));
    },
    weekOptions() {
      return Array.from({ length: weeksInYear(this.selectedYear) }, (_, i) => ({
        value: i + 1,
        label: this.dataIndex.weeks.has(`${this.selectedYear}-${i + 1}`) ? `Uge ${i + 1}` : `Uge ${i + 1} – ingen data`
      }));
    },
    filteredWeekOptions() {
      const search = this.weekSearch.trim();
      return this.weekOptions.filter((o) => String(o.value).includes(search));
    },
    selectedWeekLabel() {
      const option = this.weekOptions[this.selectedWeek - 1];
      return option ? option.label : "";
    },
    selectedDayLabel() {
      return this.selectedDay ? this.selectedDay.split("-").reverse().join("-") : "";
    },
    calendarCells() {
      const { year, month } = this.calendarMonth;
      const offset = (new Date(year, month, 1).getDay() + 6) % 7;
      const count = new Date(year, month + 1, 0).getDate();
      const cells = Array.from({ length: offset }, () => null);
      for (let day = 1; day <= count; day++) {
        const key = `${year}-${pad(month + 1)}-${pad(day)}`;
        cells.push({ day, key, hasData: this.dataIndex.days.has(key) });
      }
      return cells;
    },
    canGoPrev() {
      if (!this.availableDates.length) return false;
      const first = parseKey(this.availableDates[0]);
      return this.calendarMonth.year * 12 + this.calendarMonth.month > first.getFullYear() * 12 + first.getMonth();
    },
    canGoNext() {
      if (!this.availableDates.length) return false;
      const last = parseKey(this.availableDates[this.availableDates.length - 1]);
      return this.calendarMonth.year * 12 + this.calendarMonth.month < last.getFullYear() * 12 + last.getMonth();
    },
    // Det valgte tidsrum. Backend afgør selv slut udfra timespan.
    period() {
      if (!this.availableDates.length) return null;
      if (this.view === "day" && this.selectedDay) {
        return { start: parseKey(this.selectedDay), timespan: "day" };
      }
      if (this.view === "week" && this.selectedYear && this.selectedWeek) {
        return { start: weekStart(this.selectedYear, this.selectedWeek), timespan: "week" };
      }
      if (this.view === "month" && this.selectedYear && this.selectedMonth !== null) {
        return { start: new Date(this.selectedYear, this.selectedMonth, 1), timespan: "month" };
      }
      if (this.view === "year" && this.selectedYear) {
        return { start: new Date(this.selectedYear, 0, 1), timespan: "year" };
      }
      return null;
    }
  },
  template: `
    <div class="weather-chart" id="chart">
      <div class="controls" v-if="availableDates.length">
        <select class="form-control w-auto" :value="view" @change="onViewChange($event.target.value)">
          <option value="year">År</option>
          <option value="month">Måned</option>
          <option value="week">Uge</option>
          <option value="day">Dag</option>
        </select>

        <select v-if="view !== 'day'" class="form-control w-auto" v-model.number="selectedYear">
          <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
        </select>

        <select v-if="view === 'month'" class="form-control w-auto" v-model.number="selectedMonth">
          <option v-for="o in monthOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>

        <div v-if="view === 'week'" class="picker" @click.stop>
          <button type="button" class="form-control text-left" @click="toggle('week')">{{ selectedWeekLabel }}</button>
          <div v-if="openMenu === 'week'" class="picker-panel">
            <input type="text" class="form-control" placeholder="Søg ugenummer" v-model="weekSearch">
            <div class="week-list">
              <button type="button" class="dropdown-item" v-for="o in filteredWeekOptions" :key="o.value"
                @click="selectWeek(o.value)">{{ o.label }}</button>
            </div>
          </div>
        </div>

        <div v-if="view === 'day'" class="picker" @click.stop>
          <button type="button" class="form-control text-left" @click="toggle('day')">{{ selectedDayLabel }}</button>
          <div v-if="openMenu === 'day'" class="picker-panel">
            <div class="calendar-header">
              <button type="button" class="btn btn-sm" :disabled="!canGoPrev" @click="moveCalendar(-1)">&lsaquo;</button>
              <strong>{{ months[calendarMonth.month] }} {{ calendarMonth.year }}</strong>
              <button type="button" class="btn btn-sm" :disabled="!canGoNext" @click="moveCalendar(1)">&rsaquo;</button>
            </div>
            <div class="calendar-grid">
              <span v-for="name in weekdayHeads" :key="name">{{ name }}</span>
              <template v-for="(cell, i) in calendarCells" :key="i">
                <span v-if="cell === null"></span>
                <button v-else type="button" class="calendar-day"
                  :class="{ 'has-data': cell.hasData, active: cell.key === selectedDay }"
                  :disabled="!cell.hasData" @click="selectDay(cell.key)">{{ cell.day }}</button>
              </template>
            </div>
          </div>
        </div>
      </div>

      <div class="controls"> 
        <label><input type="checkbox" v-model="showTemp"> <span class="legend-box" :style="{ background: tempColor }"></span> Temperatur (°C)</label>
        <label><input type="checkbox" v-model="showHum"> <span class="legend-box" :style="{ background: humColor }"></span> Luftfugtighed (%)</label>
      </div>
      <div class="axis-headings">
        <span class="y-axis-heading y-temp" :style="{ color: tempColor }">Temperatur (°C)</span>
        <span class="y-axis-heading y-hum" :style="{ color: humColor }">Luftfugtighed (%)</span>
      </div>
      <canvas ref="canvas"></canvas>
      <div id="humidityThresholds">
        Grænser for Luftfugtighed: 0 - 59% sikkerzone(grøn) · 60 - 69% risikozone(gul) · &gt; 70% kritisk zone(rød)
      </div>
    </div>
  `,
  async mounted() {
    this.requestId = 0;

    const chart = new Chart(this.$refs.canvas, {
      type: "line",
      plugins: [humidityBackgroundZones],
      data: {
        labels: [],
        datasets: [
          {
            label: "Temperatur (°C)",
            data: [],
            yAxisID: "yTemp",
            borderColor: TEMP_COLOR,
            hidden: !this.showTemp
          },
          {
            label: "Luftfugtighed (%)",
            data: [],
            yAxisID: "yHum",
            borderColor: HUM_COLOR,
            hidden: !this.showHum
          }
        ]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { autoSkip: false } },
          yTemp: { position: "left", min: -10, max: 50, ticks:{color: TEMP_COLOR, stepSize: 5, callback: (value) => value <= 45 && value >= -5 ? value : ""} },
          yHum: { position: "right", min: -10, max: 110, ticks:{color: HUM_COLOR, stepSize: 5, callback: (value) => value <= 100 && value >= 0 ? value : ""} },
          
        }
      }
    });

    this.chart = Vue.markRaw(chart);

    document.addEventListener("click", this.closeMenu);
    await this.loadDates();
  },
  beforeUnmount() {
    document.removeEventListener("click", this.closeMenu);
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
    period() {
      this.loadMeasurements();
    },
    // Uge 53 findes ikke alle år
    selectedYear() {
      if (this.view === "week" && this.selectedWeek > weeksInYear(this.selectedYear)) {
        this.selectedWeek = weeksInYear(this.selectedYear);
      }
    }
  },
  methods: {
    async loadDates() {
      try {
        const response = await axios.get(`${baseUri}/dates`);
        const rows = response.status === 204 || !response.data ? [] : response.data;
        this.availableDates = rows
          .map((m) => {
            const d = new Date(m.time * 1000);
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
          })
          .sort();
        this.setDefaults();
      } catch (ex) {
        this.availableDates = [];
      }
    },
    async loadMeasurements() {
      const period = this.period;
      if (!period) return;

      const id = ++this.requestId;
      let rows = [];
      try {
        const response = await axios.get(baseUri, {
          headers: {
            startTime: String(Math.floor(period.start.getTime() / 1000)),
            timespan: period.timespan
          }
        });
        if (response.status !== 204 && response.data) rows = response.data;
      } catch (ex) {
        rows = [];
      }

      if (id !== this.requestId) return; // nyere valg er på vej
      this.setChartData(period, rows);
    },
    slotLabels(period) {
      if (period.timespan === "day") return Array.from({ length: 24 }, (_, i) => pad(i));
      if (period.timespan === "week") return WEEKDAYS;
      if (period.timespan === "month") {
        const days = new Date(period.start.getFullYear(), period.start.getMonth() + 1, 0).getDate();
        return Array.from({ length: days }, (_, i) => String(i + 1));
      }
      return MONTHS;
    },
    slotIndex(date, timespan) {
      if (timespan === "day") return date.getHours();
      if (timespan === "week") return (date.getDay() + 6) % 7;
      if (timespan === "month") return date.getDate() - 1;
      return date.getMonth();
    },
    setChartData(period, rows) {
      const labels = this.slotLabels(period);
      const temp = labels.map(() => null);
      const hum = labels.map(() => null);

      rows.forEach((m) => {
        const i = this.slotIndex(new Date(m.time * 1000), period.timespan);
        temp[i] = m.temperature;
        hum[i] = m.humidity;
      });

      this.chart.data.labels = labels;
      this.chart.data.datasets[0].data = temp;
      this.chart.data.datasets[1].data = hum;
      this.chart.update();
    },
    onViewChange(value) {
      this.view = value;
      this.openMenu = null;
      this.setDefaults();
    },
    setDefaults() {
      if (!this.availableDates.length) return;

      const latestKey = this.availableDates[this.availableDates.length - 1];
      const latest = parseKey(latestKey);
      const now = new Date();

      if (this.view === "day") {
        this.selectedDay = latestKey;
      } else if (this.view === "year") {
        this.selectedYear = latest.getFullYear();
      } else if (this.view === "month") {
        this.selectedYear = latest.getFullYear();
        this.selectedMonth = latest.getFullYear() === now.getFullYear() ? now.getMonth() : latest.getMonth();
      } else if (this.view === "week") {
        const latestWeek = isoWeek(latest);
        const currentWeek = isoWeek(now);
        this.selectedYear = latestWeek.year;
        this.selectedWeek = latestWeek.year === currentWeek.year ? currentWeek.week : latestWeek.week;
      }
    },
    toggle(name) {
      this.openMenu = this.openMenu === name ? null : name;
      if (this.openMenu === "week") this.weekSearch = "";
      if (this.openMenu === "day") {
        const d = parseKey(this.selectedDay);
        this.calendarMonth = { year: d.getFullYear(), month: d.getMonth() };
      }
    },
    closeMenu() {
      this.openMenu = null;
    },
    selectWeek(week) {
      this.selectedWeek = week;
      this.openMenu = null;
    },
    selectDay(key) {
      this.selectedDay = key;
      this.openMenu = null;
    },
    moveCalendar(step) {
      const d = new Date(this.calendarMonth.year, this.calendarMonth.month + step, 1);
      this.calendarMonth = { year: d.getFullYear(), month: d.getMonth() };
    }
  }
};