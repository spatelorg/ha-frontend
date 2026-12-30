/**
 * Electric vehicle charging as its own energy consumer.
 *
 * An EV is a consumer, not a producer: its energy is deducted from the home
 * consumption total and drawn as its own consumer. It lives in energy_sources
 * rather than device_consumption because device_consumption entries are by
 * definition a breakdown *of* home consumption.
 */
import type {
  EnergyConsumptionData,
  EnergyPreferences,
  computeConsumptionSingle,
} from "./energy";

export interface EVSourceTypeEnergyPreference {
  type: "ev";

  stat_energy_from: string;
  stat_rate?: string;
  name?: string;
}

export const emptyEVEnergyPreference = (): EVSourceTypeEnergyPreference => ({
  type: "ev",
  stat_energy_from: "",
});

export interface EVConsumption {
  // used_total minus the EV.
  used_home: number;
  used_ev: number;
  // Source split of used_ev.
  ev_solar: number;
  ev_grid: number;
  ev_battery: number;
}

export type EVConsumptionSeries = {
  [key in keyof EVConsumption]: Record<number, number>;
};

export const EV_CONSUMPTION_KEYS = [
  "used_home",
  "used_ev",
  "ev_solar",
  "ev_grid",
  "ev_battery",
] as const satisfies readonly (keyof EVConsumption)[];

export const emptyEVConsumptionSeries = (): EVConsumptionSeries => ({
  used_home: {},
  used_ev: {},
  ev_solar: {},
  ev_grid: {},
  ev_battery: {},
});

export const emptyEVConsumptionTotals = (): EVConsumption => ({
  used_home: 0,
  used_ev: 0,
  ev_solar: 0,
  ev_grid: 0,
  ev_battery: 0,
});

/**
 * Splits total consumption into home and EV. used_total can be negative on a
 * net-export interval. used_ev is clamped to 0 there, so
 * used_home + used_ev === used_total still holds with a negative used_home.
 */
export const splitHomeAndEV = (usedTotal: number, ev: number | undefined) => {
  const used_ev = Math.min(Math.max(ev || 0, 0), Math.max(usedTotal, 0));
  return { used_home: usedTotal - used_ev, used_ev };
};

/**
 * Splits the result of computeConsumptionSingle between home and EV. The EV
 * draws from the same mix as the home, so each source is split on the EV's
 * share. used_{solar,battery,grid} become the home's part, and adding
 * ev_{solar,battery,grid} gives the original split again, so no energy is
 * created or lost by the categorization.
 */
export const splitEVConsumption = (
  flows: ReturnType<typeof computeConsumptionSingle>,
  ev: number | undefined
): ReturnType<typeof computeConsumptionSingle> & EVConsumption => {
  const { used_home, used_ev } = splitHomeAndEV(flows.used_total, ev);
  const share = flows.used_total > 0 ? used_ev / flows.used_total : 0;
  const ev_solar = flows.used_solar * share;
  const ev_battery = flows.used_battery * share;
  const ev_grid = flows.used_grid * share;
  return {
    ...flows,
    used_solar: flows.used_solar - ev_solar,
    used_grid: flows.used_grid - ev_grid,
    used_battery: flows.used_battery - ev_battery,
    used_home,
    used_ev,
    ev_solar,
    ev_grid,
    ev_battery,
  };
};

/** Folds the EV back into the source split, for views that carve it out last. */
export const mergeEVIntoSources = (
  consumption: EnergyConsumptionData
): EnergyConsumptionData => {
  const add = (a: Record<number, number>, b: Record<number, number>) =>
    Object.fromEntries(
      Object.entries(a).map(([t, value]) => [t, value + (b[t] ?? 0)])
    );
  const { total } = consumption;
  return {
    ...consumption,
    used_solar: add(consumption.used_solar, consumption.ev_solar),
    used_grid: add(consumption.used_grid, consumption.ev_grid),
    used_battery: add(consumption.used_battery, consumption.ev_battery),
    total: {
      ...total,
      used_solar: total.used_solar + total.ev_solar,
      used_grid: total.used_grid + total.ev_grid,
      used_battery: total.used_battery + total.ev_battery,
    },
  };
};

/** Live power drawn by all EVs, or undefined when no EV has a power sensor. */
export const getEVPower = (
  prefs: EnergyPreferences,
  getPower: (entityId: string) => number | undefined
): number | undefined => {
  let watts: number | undefined;
  for (const source of prefs.energy_sources) {
    if (source.type === "ev" && source.stat_rate) {
      const value = getPower(source.stat_rate);
      if (value !== undefined) {
        watts = (watts ?? 0) + Math.max(value, 0);
      }
    }
  }
  return watts;
};
