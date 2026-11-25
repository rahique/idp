import "server-only";
import type { Database } from "firebase-admin/database";
import type { Box } from "@/core/domain/box";
import type { BoxStore } from "@/core/ports/pairing";
import { rtdbPaths } from "./paths";

export class AdminBoxStore implements BoxStore {
  constructor(private readonly db: Database) {}

  async createIfMissing(ownerUid: string, box: Box): Promise<void> {
    await this.db.ref(rtdbPaths.box(ownerUid, box.id)).transaction((current) => current ?? box);
  }

  async remove(ownerUid: string, boxId: string): Promise<void> {
    await this.db.ref(rtdbPaths.box(ownerUid, boxId)).remove();
  }
}
