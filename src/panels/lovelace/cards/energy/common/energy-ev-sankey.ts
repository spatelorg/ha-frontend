import type { LocalizeFunc } from "../../../../../common/translations/localize";
import type {
  Link,
  Node,
} from "../../../../../components/chart/ha-sankey-chart";

type SourceType = "solar" | "grid" | "battery";

export type EVSourceSplit = Record<`used_${SourceType}`, number> &
  Record<`ev_${SourceType}`, number>;

export const computeEVSankeyNode = (
  value: number,
  localize: LocalizeFunc,
  computedStyle: CSSStyleDeclaration
): Node => ({
  id: "ev",
  label: localize("ui.panel.lovelace.cards.energy.energy_distribution.ev"),
  value,
  color: computedStyle.getPropertyValue("--energy-ev-color").trim(),
  index: 1,
});

/**
 * Takes links that feed home with home and EV combined, and moves the EV's
 * share of each source over to the "ev" node. Source ids are either the type
 * ("grid") or a single source of it ("grid:<statistic>").
 */
export const splitSankeyEVLinks = (
  links: Link[],
  split: EVSourceSplit
): Link[] =>
  links.flatMap((link) => {
    if (link.target !== "home" || link.value === undefined) {
      return [link];
    }
    const type = link.source.split(":")[0] as SourceType;
    const ev = split[`ev_${type}`];
    if (!(ev > 0)) {
      return [link];
    }
    const share = ev / (split[`used_${type}`] + ev);
    return [
      { ...link, value: link.value * (1 - share) },
      { ...link, target: "ev", value: link.value * share },
    ];
  });
