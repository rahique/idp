import type { Alert } from "../domain/alert";
import type { Box } from "../domain/box";
import type { TelemetrySnapshot } from "../domain/telemetry";
import type { TemperatureUnit } from "../services/units";

export interface AlertContext {
  box: Box;
  snapshot: TelemetrySnapshot;
  now: number;
  /** Unit for temperatures in alert messages (values are always stored in °C). */
  unit?: TemperatureUnit;
}

/**
 * One alert condition. Each rule has a single job (Single Responsibility), and
 * new conditions are added by writing a new rule, not by editing the engine
 * (Open/Closed). A rule may raise several alerts (e.g. one per shelf).
 */
export interface AlertRule {
  evaluate(context: AlertContext): Alert[];
}
