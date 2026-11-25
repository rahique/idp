import type { Shelf } from "./shelf";

/**
 * A Box is one physical container (fridge, storage unit) monitored by exactly
 * one ESP32 device and connected to an account with its pairing code. Door and
 * temperature belong to the box; occupancy belongs to its shelves.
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
  /** Ordered by sensor slot: shelves[0] reads the device's first shelf sensor. */
  shelves: Shelf[];
  createdAt: number;
}

export const DEFAULT_THRESHOLDS: TemperatureThresholds = { minC: 2, maxC: 8 };
