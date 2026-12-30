/**
 * EV parts of the energy distribution card: the EV circle below home, the box
 * that groups the two consumers, and the water circle pushed below that box.
 */
import { mdiCarElectric, mdiWater } from "@mdi/js";
import { css, html, svg } from "lit";
import { classMap } from "lit/directives/class-map";
import type { LocalizeFunc } from "../../../../common/translations/localize";
import "../../../../components/ha-svg-icon";
import type { EnergyConsumptionData } from "../../../../data/energy";
import { formatConsumptionShort } from "../../../../data/energy";
import type { EVConsumption } from "../../../../data/energy-ev";
import type { FrontendLocaleData } from "../../../../data/translation";
import {
  ENERGY_DISTRIBUTION_HOME_CIRCLE_CIRCUMFERENCE as CIRCLE_CIRCUMFERENCE,
  computeEnergyDistributionHomeCircleArcs,
} from "./energy-distribution-home-circle";
import { renderEnergyFlowDots } from "./energy-flow-dots";

// Consumer group box geometry, mirrored by .consumer-group in the styles.
// The stroked path is inset by half the 2px stroke, so it is a
// 94x220 rounded rect with a 15px radius.
const CONSUMER_GROUP_WIDTH = 96;
const CONSUMER_GROUP_HEIGHT = 222;
const CONSUMER_GROUP_RADIUS = 15;

/**
 * What the supply lines carry: they end at the consumer group, so home and EV
 * together. The home circle's own values stay home only.
 */
export const computeConsumerFlows = (
  total: EnergyConsumptionData["total"]
) => ({
  solar: total.used_solar + total.ev_solar,
  grid: Math.max(total.used_grid + total.ev_grid, 0),
  battery: Math.max(total.used_battery + total.ev_battery, 0),
});

/**
 * The EV circle, rendered directly below home so the consumer group box can
 * enclose the two of them.
 *
 * It deliberately has no connector of its own: the EV is a consumer alongside
 * home rather than a sub-item of it, and the group box is what carries that
 * relationship. The supply lines stop at the box edge. It draws its own
 * source-mix ring from the EV's split, kept to solar/battery/grid (the
 * low-carbon split is only meaningful for Home's ring).
 */
export const renderEvCircle = (
  localize: LocalizeFunc,
  locale: FrontendLocaleData,
  consumption: EVConsumption,
  targetEnergyUnit: string | undefined,
  hasSolar: boolean,
  hasGrid: boolean
) => {
  const {
    solar: solarCircumference,
    battery: batteryCircumference,
    grid: gridCircumference,
  } = computeEnergyDistributionHomeCircleArcs({
    usedSolar: consumption.ev_solar,
    usedBattery: consumption.ev_battery,
    usedGrid: consumption.ev_grid,
    hasSolar,
    hasGrid,
  });
  const hasRing =
    solarCircumference !== undefined ||
    batteryCircumference !== undefined ||
    gridCircumference !== undefined;
  return html`<div class="circle-container ev bottom">
    <div class="circle ${classMap({ border: !hasRing })}">
      <ha-svg-icon .path=${mdiCarElectric}></ha-svg-icon>
      ${formatConsumptionShort(
        locale,
        Math.max(0, consumption.used_ev),
        "kWh",
        targetEnergyUnit
      )}
      ${
        hasRing
          ? html`<svg>
              ${
                solarCircumference !== undefined
                  ? svg`<circle
                  class="solar"
                  cx="40"
                  cy="40"
                  r="38"
                  stroke-dasharray="${solarCircumference} ${
                    CIRCLE_CIRCUMFERENCE - solarCircumference
                  }"
                  shape-rendering="geometricPrecision"
                  stroke-dashoffset="-${
                    CIRCLE_CIRCUMFERENCE - solarCircumference
                  }"
                />`
                  : ""
              }
              ${
                batteryCircumference
                  ? svg`<circle
                  class="battery"
                  cx="40"
                  cy="40"
                  r="38"
                  stroke-dasharray="${batteryCircumference} ${
                    CIRCLE_CIRCUMFERENCE - batteryCircumference
                  }"
                  stroke-dashoffset="-${
                    CIRCLE_CIRCUMFERENCE -
                    batteryCircumference -
                    (solarCircumference || 0)
                  }"
                  shape-rendering="geometricPrecision"
                />`
                  : ""
              }
              ${
                gridCircumference
                  ? svg`<circle
                  class="grid"
                  cx="40"
                  cy="40"
                  r="38"
                  stroke-dasharray="${gridCircumference} ${
                    CIRCLE_CIRCUMFERENCE - gridCircumference
                  }"
                  stroke-dashoffset="-${
                    CIRCLE_CIRCUMFERENCE -
                    gridCircumference -
                    (batteryCircumference || 0) -
                    (solarCircumference || 0)
                  }"
                  shape-rendering="geometricPrecision"
                />`
                  : ""
              }
            </svg>`
          : ""
      }
    </div>
    <span class="label"
      >${localize(
        "ui.panel.lovelace.cards.energy.energy_distribution.ev"
      )}</span
    >
  </div>`;
};

/**
 * The water circle when the EV is also present: it sits below the consumer
 * group box instead of directly below home, so its feed line stops at the
 * box's border - otherwise it visually runs into the EV circle, which water
 * does not feed.
 */
export const renderEvWaterRow = (
  localize: LocalizeFunc,
  locale: FrontendLocaleData,
  waterUsage: number | null,
  waterUnit: string,
  animate: boolean
) =>
  html`<div class="row">
    <div class="spacer"></div>
    <div class="spacer"></div>
    <div class="circle-container water bottom crosses-group">
      <div class="flow">
        <svg width="80" height="30">
          <path d="M40 30 v-22" id="water" />
        </svg>
        ${renderEnergyFlowDots([
          animate &&
            waterUsage && {
              path: "water",
              className: "water",
              duration: 2,
            },
        ])}
      </div>
      <div class="circle">
        <ha-svg-icon .path=${mdiWater}></ha-svg-icon>
        ${formatConsumptionShort(locale, waterUsage, waterUnit)}
      </div>
      <span class="label"
        >${localize(
          "ui.panel.lovelace.cards.energy.energy_distribution.water"
        )}</span
      >
    </div>
  </div>`;

/**
 * Encloses home and the EV so they read as two consumers of the same supply.
 * The electricity lines stop at its edge; gas and water cross it, because they
 * feed the home only.
 */
export const renderConsumerGroup = (aboveWaterRow: boolean) =>
  html`<div
    class="consumer-group-wrap ${classMap({
      // A water row below the box pushes the card's bottom edge down; both
      // this and .lines are bottom-anchored, so they have to be lifted by
      // that row's height.
      "above-water-row": aboveWaterRow,
    })}"
  >
    <div class="consumer-group-row">
      <div class="consumer-group">
        <svg
          width=${CONSUMER_GROUP_WIDTH}
          height=${CONSUMER_GROUP_HEIGHT}
          viewBox="0 0 ${CONSUMER_GROUP_WIDTH} ${CONSUMER_GROUP_HEIGHT}"
        >
          ${svg`<rect
            class="track"
            x="1"
            y="1"
            width="${CONSUMER_GROUP_WIDTH - 2}"
            height="${CONSUMER_GROUP_HEIGHT - 2}"
            rx="${CONSUMER_GROUP_RADIUS}"
          />`}
        </svg>
      </div>
    </div>
  </div>`;

// Include before the card's own styles: the ring's circle.solar/.battery/.grid
// rules have to win over .ev circle.
export const energyDistributionEvStyles = css`
  .lines.high.above-water-row {
    bottom: 210px;
  }
  /* Mirrors .row's centering so the box lands on the right-hand column without
     hardcoding any horizontal offset. The box sits 8px outside the home and EV
     circles. Everything that has to meet its border is offset by that same
     amount in CSS pixels - never in viewBox units, since a unit is 1.8-3.4px
     depending on card width. */
  .consumer-group-wrap {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 12px;
    height: 222px;
    /* Same horizontal padding as .lines so this lines up with .row, which is
       laid out inside the card's content padding. */
    padding: 0 16px;
    box-sizing: border-box;
    pointer-events: none;
  }
  .consumer-group-wrap.above-water-row {
    bottom: 122px;
  }
  .consumer-group-row {
    display: flex;
    justify-content: flex-end;
    max-width: 500px;
    height: 100%;
    margin: 0 auto;
  }
  .consumer-group {
    box-sizing: border-box;
    /* 80px circle + 8px padding each side. Mirrors CONSUMER_GROUP_WIDTH /
       CONSUMER_GROUP_HEIGHT. */
    width: 96px;
    height: 100%;
    margin-right: -8px;
  }
  /* A plain grouping border around Home and EV - each of them draws its own
     source-mix ring on its own circle instead. */
  .consumer-group rect {
    fill: none;
    stroke-width: 2;
  }
  .consumer-group rect.track {
    stroke: var(--divider-color);
  }
  /* The flow keeps its exact original geometry - x=0 on the grid circle, x=50
     on the card's centre line (so the vertical solar/battery lines stay centred
     on those circles), x=100 on the home circle. Resizing it to reach the box
     border would move x=50 off centre, so instead the last 8px are simply not
     painted, which lands the horizontal lines on the box border without
     disturbing any coordinate. */
  .lines.with-consumer-group .flow {
    clip-path: inset(0 8px 0 0);
  }
  /* With the EV present, the water row sits below the consumer group box. Only
     "top" is changed here: it is a paint-time offset that doesn't reserve extra
     flow space, so it can't push .consumer-group-wrap's bottom-anchored
     position around. */
  .circle-container.water.bottom.crosses-group {
    top: -5px;
  }
  .circle-container.ev {
    margin-left: 4px;
    height: 110px;
    justify-content: flex-end;
  }
  .ev path,
  .ev circle {
    stroke: var(--energy-ev-color);
  }
  .ev .circle {
    border-width: 0;
    border-color: var(--energy-ev-color);
  }
  .ev .circle.border {
    border-width: 2px;
  }
`;
