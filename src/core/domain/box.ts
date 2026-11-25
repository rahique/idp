/**
 * A Box is one physical container (fridge, storage unit) monitored by exactly
 * one ESP32 device. The dashboard supports any number of boxes; today there is
 * one.
 */

export interface TemperatureThresholds {
  minC: number;
  maxC: number;
}

export interface Box {
  /** Equals `deviceId` while every box has exactly one ESP32 (decision.md D-006). */
  id: string;
  name: string;
  description: string;
  location: string;
  /** Hardware ID of the paired ESP32 (e.g. "FRIDGE-A1B2"). */
  deviceId: string;
  thresholds: TemperatureThresholds;
  createdAt: number;
}

export const DEFAULT_THRESHOLDS: TemperatureThresholds = { minC: 2, maxC: 8 };
