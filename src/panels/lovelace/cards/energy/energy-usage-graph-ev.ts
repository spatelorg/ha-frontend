import { html, type TemplateResult } from "lit";
import type { CallbackDataParams } from "echarts/types/dist/shared";
import type { LocalizeFunc } from "../../../../common/translations/localize";
import { formatNumber } from "../../../../common/number/format_number";
import type { EnergyConsumptionData } from "../../../../data/energy";
import type { FrontendLocaleData } from "../../../../data/translation";

type UsageData = Partial<
  Record<string, Record<string, Record<number, number>>>
>;

// Series id of the EV bar, built as `${statId}-${type}` by the usage graph.
const EV_SERIES_ID = "used_ev-used_ev";

const carve = (
  sets: (Record<string, Record<number, number>> | undefined)[],
  start: number,
  amount: number
) => {
  const series = sets.flatMap((set) => Object.values(set ?? {}));
  const total = series.reduce((sum, stats) => sum + (stats[start] || 0), 0);
  if (amount <= 0 || total <= 0) {
    return;
  }
  // Distribute across the series in proportion to what each contributed, so
  // the subtracted amounts sum to exactly the carved amount.
  const scale = Math.min(amount, total) / total;
  series.forEach((stats) => {
    if (stats[start]) {
      stats[start] -= stats[start] * scale;
    }
  });
};

/**
 * The consumption bars are built with the EV included. Take its share out of
 * each source and add it as its own series, so every bar keeps its height.
 */
export const carveEVFromUsage = (
  usage: UsageData,
  consumption: EnergyConsumptionData
) => {
  Object.entries(consumption.used_ev).forEach(([key, used]) => {
    const start = Number(key);
    const solar = consumption.ev_solar[start] ?? 0;
    const grid = consumption.ev_grid[start] ?? 0;
    const battery = consumption.ev_battery[start] ?? 0;
    carve([usage.used_solar], start, solar);
    carve([usage.from_grid, usage.used_grid], start, grid);
    carve([usage.from_battery, usage.used_battery], start, battery);
    // What no source accounts for was measured by the home meter only
    carve([usage.used_home], start, used - solar - grid - battery);
  });
  usage.used_ev = { used_ev: consumption.used_ev };
};

/**
 * Tooltip total. When the bucket includes EV charging, the total is split into
 * home and EV rather than shown as one combined figure.
 */
export const formatEVTooltipTotal = (
  total: number,
  params: CallbackDataParams[],
  localize: LocalizeFunc,
  locale: FrontendLocaleData,
  formatTotal: (value: number) => string
): string | TemplateResult => {
  const evTotal = params
    .filter(
      (param) =>
        String(param.seriesId ?? "").replace(/^compare-/, "") === EV_SERIES_ID
    )
    .reduce((sum, param) => sum + ((param.value?.[1] as number) || 0), 0);

  if (evTotal <= 0) {
    return formatTotal(total);
  }

  return html`${localize(
      "ui.panel.lovelace.cards.energy.energy_usage_graph.total_home",
      { num: formatNumber(total - evTotal, locale) }
    )}<br />${localize(
      "ui.panel.lovelace.cards.energy.energy_usage_graph.total_ev",
      { num: formatNumber(evTotal, locale) }
    )}`;
};
