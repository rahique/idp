"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { dataSource } from "@/config/env";
import { useAuth } from "@/features/auth/auth-provider";
import { createFirebaseServices, createMockServices, type ClientServices } from "./client-services";

const ServicesContext = createContext<ClientServices | null>(null);

export function ServicesProvider({ children }: { children: ReactNode }) {
  const { user, getIdToken } = useAuth();
  const uid = user?.uid ?? null;
  // Services live as long as the user; the token getter is read through a ref so they need not be rebuilt.
  const getIdTokenRef = useRef(getIdToken);
  useEffect(() => {
    getIdTokenRef.current = getIdToken;
  }, [getIdToken]);
  const [mockServices] = useState(() => (dataSource === "mock" ? createMockServices() : null));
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

  const services = mockServices ?? (firebaseServices?.uid === uid ? firebaseServices?.services : null) ?? null;
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

/** Returns null until a user is signed in (Firebase mode). */
export function useServices(): ClientServices | null {
  return useContext(ServicesContext);
}
