"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { dataSource, deviceUrl } from "@/config/env";
import { useAuth } from "@/features/auth/auth-provider";
import { createDeviceServices, createFirebaseServices, type ClientServices } from "./client-services";

/** Services that need no signed-in user: one ESP32 on the local network. */
function createLocalServices(): ClientServices | null {
  return dataSource === "device" ? createDeviceServices(deviceUrl) : null;
}

const ServicesContext = createContext<ClientServices | null>(null);

export function ServicesProvider({ children }: { children: ReactNode }) {
  const { user, getIdToken } = useAuth();
  const uid = user?.uid ?? null;
  // Services live as long as the user; the token getter is read through a ref so they need not be rebuilt.
  const getIdTokenRef = useRef(getIdToken);
  useEffect(() => {
    getIdTokenRef.current = getIdToken;
  }, [getIdToken]);
  const [localServices] = useState(createLocalServices);
  const [firebaseServices, setFirebaseServices] = useState<{ uid: string; services: ClientServices } | null>(null);

  useEffect(() => {
    if (dataSource !== "firebase" || !uid) return;
    let cancelled = false;
    createFirebaseServices(uid, () => getIdTokenRef.current()).then((services) => {
      if (!cancelled) setFirebaseServices({ uid, services });
    });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const services = localServices ?? (firebaseServices?.uid === uid ? firebaseServices?.services : null) ?? null;
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

/** Returns null until a user is signed in (Firebase mode). */
export function useServices(): ClientServices | null {
  return useContext(ServicesContext);
}
