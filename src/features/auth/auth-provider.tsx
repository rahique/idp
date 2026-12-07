"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { dataSource } from "@/config/env";

export interface AuthUser {
  uid: string;
  email: string | null;
}

export type AuthState =
  | { status: "loading"; user: null }
  | { status: "signed-in"; user: AuthUser }
  | { status: "signed-out"; user: null };

export interface AuthActions {
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Firebase ID token for calls to our own API routes. */
  getIdToken(): Promise<string | null>;
}

type AuthContextValue = AuthState & AuthActions;

const AuthContext = createContext<AuthContextValue | null>(null);

const LOCAL_USER: AuthUser = { uid: "local-user", email: null };

/** Device mode: no accounts without Firebase, so the person at this computer is always signed in. */
function useLocalAuth(): AuthContextValue {
  return useMemo(
    () => ({
      status: "signed-in" as const,
      user: LOCAL_USER,
      signIn: async () => {},
      signOut: async () => {},
      getIdToken: async () => null,
    }),
    [],
  );
}

function useFirebaseAuth(): AuthContextValue {
  const [state, setState] = useState<AuthState>({ status: "loading", user: null });

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    // Loaded lazily so device mode never initialises Firebase.
    Promise.all([import("firebase/auth"), import("@/lib/firebase/client")]).then(([authSdk, client]) => {
      if (cancelled) return;
      unsubscribe = authSdk.onAuthStateChanged(client.getClientAuth(), (user) =>
        setState(
          user
            ? { status: "signed-in", user: { uid: user.uid, email: user.email } }
            : { status: "signed-out", user: null },
        ),
      );
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  return useMemo(
    () => ({
      ...state,
      async signIn(email, password) {
        const [authSdk, client] = await Promise.all([import("firebase/auth"), import("@/lib/firebase/client")]);
        await authSdk.signInWithEmailAndPassword(client.getClientAuth(), email, password);
      },
      async signOut() {
        const [authSdk, client] = await Promise.all([import("firebase/auth"), import("@/lib/firebase/client")]);
        await authSdk.signOut(client.getClientAuth());
      },
      async getIdToken() {
        const client = await import("@/lib/firebase/client");
        return (await client.getClientAuth().currentUser?.getIdToken()) ?? null;
      },
    }),
    [state],
  );
}

const useAuthImplementation = dataSource === "firebase" ? useFirebaseAuth : useLocalAuth;

export function AuthProvider({ children }: { children: ReactNode }) {
  const value = useAuthImplementation();
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
