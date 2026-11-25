import type { Alert } from "../domain/alert";
import type { AlertContext, AlertRule } from "./alert-rule";
import {
  DeviceOfflineRule,
  DoorOpenRule,
  ShelfEmptyRule,
  TemperatureHighRule,
  TemperatureLowRule,
} from "./rules";

/** Runs every rule it is given. The rule set is injected, never hard-coded. */
export class AlertEngine {
  constructor(private readonly rules: readonly AlertRule[]) {}

  evaluate(context: AlertContext): Alert[] {
    return this.rules
      .map((rule) => rule.evaluate(context))
      .filter((alert): alert is Alert => alert !== null);
  }
}

export function createDefaultAlertEngine(): AlertEngine {
  return new AlertEngine([
    new TemperatureHighRule(),
    new TemperatureLowRule(),
    new DoorOpenRule(),
    new ShelfEmptyRule(),
    new DeviceOfflineRule(),
  ]);
}
