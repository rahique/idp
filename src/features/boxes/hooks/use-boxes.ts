"use client";

import type { Box } from "@/core/domain/box";
import { useSubscription, type AsyncState } from "@/hooks/use-subscription";
import { useServices } from "@/providers/services-provider";

export function useBoxes(): AsyncState<Box[]> {
  const services = useServices();
  return useSubscription(services?.boxes ?? null, "all", (boxes, observer) => boxes.subscribeBoxes(observer));
}
