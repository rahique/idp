"use client";

import { createContext, createElement, useCallback, useContext, type ReactNode } from "react";
import { DEFAULT_PREFERENCES, type UserPreferences } from "@/core/domain/preferences";
import type { PreferencesRepository } from "@/core/ports/preferences";
import { formatTemperature } from "@/core/services/units";
import { useSubscription } from "@/hooks/use-subscription";
import { useServices } from "@/providers/services-provider";

interface PreferencesValue {
  preferences: UserPreferences;
  /** False until the saved preferences have loaded; forms that enter values in the user's unit must wait for it. */
  ready: boolean;
  save: (next: UserPreferences) => Promise<void>;
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

/**
 * Loads the user's preferences once for the whole app. Components read them
 * from context, so a component mounted later (e.g. a dialog) sees the loaded
 * values immediately instead of starting from the defaults.
 */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const services = useServices();
  const repository = services?.preferences ?? null;
  const state = useSubscription<PreferencesRepository, UserPreferences | null>(repository, "preferences", (repo, observer) =>
    repo.subscribePreferences(observer),
  );
  const save = useCallback(
    async (next: UserPreferences) => {
      if (!repository) throw new Error("Not signed in.");
      await repository.savePreferences(next);
    },
    [repository],
  );
  const value: PreferencesValue = {
    preferences: state.data ?? DEFAULT_PREFERENCES,
    ready: state.status !== "loading",
    save,
  };
  return createElement(PreferencesContext.Provider, { value }, children);
}

export function usePreferences(): PreferencesValue {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error("usePreferences must be used inside <PreferencesProvider>");
  return value;
}

/** Formats °C values in the user's chosen unit. */
export function useTemperatureFormat(): (celsius: number | null) => string {
  const unit = usePreferences().preferences.temperatureUnit;
  return useCallback((celsius: number | null) => formatTemperature(celsius, unit), [unit]);
}
