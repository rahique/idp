import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import type { SecretHasher } from "@/core/ports/devices";

export const sha256Hasher: SecretHasher = {
  hash(secret) {
    return createHash("sha256").update(secret.toUpperCase()).digest("hex");
  },
  verify(secret, hash) {
    const actual = Buffer.from(this.hash(secret), "hex");
    const expected = Buffer.from(hash, "hex");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  },
};
