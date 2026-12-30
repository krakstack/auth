// oxlint-disable-next-line krak-stack/no-runtime-imports -- Synchronous adapter for SHA-256 identifiers and OAuth state.
import { createHash, randomBytes } from "node:crypto";

export const randomSecret = () => randomBytes(32).toString("base64url");

export const sha256 = (value: string, encoding: "hex" | "base64url" = "hex") =>
  createHash("sha256").update(value).digest(encoding);
