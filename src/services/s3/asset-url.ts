import { authOrigin } from "@/lib/domain-utils";

export const s3AssetUrl = (key: string) => {
  const path = `/api/auth/assets/${key.split("/").map(encodeURIComponent).join("/")}`;
  return new URL(path, authOrigin()).toString();
};
