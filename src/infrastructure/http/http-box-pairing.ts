import { AppError, type AppErrorCode } from "@/core/errors/app-error";
import type { BoxSetup } from "@/core/domain/pairing";
import type { BoxPairing } from "@/core/ports/pairing";

/** Calls our own API routes; the server verifies the claim with the Admin SDK. */
export class HttpBoxPairing implements BoxPairing {
  constructor(private readonly getIdToken: () => Promise<string | null>) {}

  async pair(code: string, setup: BoxSetup): Promise<{ boxId: string }> {
    return this.request("/api/boxes/pair", { method: "POST", body: JSON.stringify({ code, ...setup }) });
  }

  async unpair(boxId: string): Promise<void> {
    await this.request(`/api/boxes/${encodeURIComponent(boxId)}`, { method: "DELETE" });
  }

  private async request<T>(url: string, init: RequestInit): Promise<T> {
    const token = await this.getIdToken();
    const response = await fetch(url, {
      ...init,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const error = body?.error as { code?: AppErrorCode; message?: string } | undefined;
      throw new AppError(error?.code ?? "VALIDATION", error?.message ?? `Request failed (${response.status}).`);
    }
    return body as T;
  }
}
