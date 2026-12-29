import { KrakstackAuthRequired } from "@krak-stack/auth/auth-provider/react";
import type { ReactNode } from "react";
import { Loading } from "@krak-stack/registry/loading/react";

export const Example = ({ children }: { children: ReactNode }) => (
  <KrakstackAuthRequired fallback={<Loading />}>
    {children}
  </KrakstackAuthRequired>
);
