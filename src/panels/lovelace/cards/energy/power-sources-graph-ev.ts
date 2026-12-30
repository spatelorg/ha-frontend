import type { LineSeriesOption } from "echarts/charts";
import type { CustomLegendOption } from "../../../../components/chart/ha-chart-base";
import type { LocalizeFunc } from "../../../../common/translations/localize";

const EV_SERIES_ID = "ev";

const pointValue = (point: any): [number, number] =>
  typeof point === "object" && "value" in point ? point.value : point;

/**
 * The EV is a consumer, not a source: it's drawn as its own line on top of the
 * source stack (like the usage line) rather than stacked with
 * solar/battery/grid, so it doesn't inflate the supply total.
 */
export const pushEVSeries = (
  datasets: LineSeriesOption[],
  legendData: NonNullable<CustomLegendOption["data"]>,
  data: [number, number][],
  series: LineSeriesOption,
  localize: LocalizeFunc,
  computedStyles: CSSStyleDeclaration,
  value: string | undefined
) => {
  const name = localize("ui.panel.lovelace.cards.energy.power_graph.ev");
  const color = computedStyles.getPropertyValue("--energy-ev-color");
  datasets.push({
    ...series,
    id: EV_SERIES_ID,
    name,
    color,
    lineStyle: {
      width: 1.5,
    },
    data,
    z: 4,
  });
  legendData.push({
    id: EV_SERIES_ID,
    name,
    value,
    itemStyle: {
      color,
    },
  });
};

export const isSourceSeries = (dataset: LineSeriesOption) =>
  dataset.id !== EV_SERIES_ID;

/**
 * The consumption line is the source stack, which is *total* consumption, so
 * the home's own consumption is what's left once the EV's charging power is
 * taken out. Mirrors the historical split (used_home = used_total - used_ev).
 */
export const deductEVFromUsage = (
  usageData: NonNullable<LineSeriesOption["data"]>,
  datasets: LineSeriesOption[]
) => {
  const evData = datasets.find((dataset) => !isSourceSeries(dataset))?.data;
  if (!evData) {
    return;
  }
  // Matched by timestamp, the two lines don't share points without a source
  const evByTime = new Map(evData.map(pointValue));
  usageData.forEach((point: any, i) => {
    usageData[i] = [
      point[0],
      Math.max(0, point[1] - (evByTime.get(point[0]) ?? 0)),
    ];
  });
};
