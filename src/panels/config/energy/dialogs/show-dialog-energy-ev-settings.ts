import { fireEvent } from "../../../../common/dom/fire_event";
import type {
  DeviceConsumptionEnergyPreference,
  EnergyInfo,
} from "../../../../data/energy";
import type { EVSourceTypeEnergyPreference } from "../../../../data/energy-ev";
import type { StatisticsMetaData } from "../../../../data/recorder";

export interface EnergySettingsEVDialogParams {
  info: EnergyInfo;
  source?: EVSourceTypeEnergyPreference;
  ev_sources: EVSourceTypeEnergyPreference[];
  device_consumptions: DeviceConsumptionEnergyPreference[];
  statsMetadata?: Record<string, StatisticsMetaData>;
  saveCallback: (source: EVSourceTypeEnergyPreference) => Promise<void>;
}

export const showEnergySettingsEVDialog = (
  element: HTMLElement,
  dialogParams: EnergySettingsEVDialogParams
): void => {
  fireEvent(element, "show-dialog", {
    dialogTag: "dialog-energy-ev-settings",
    dialogImport: () => import("./dialog-energy-ev-settings"),
    dialogParams: dialogParams,
  });
};
