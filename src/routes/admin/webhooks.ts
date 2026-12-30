import { Webhooks } from "@/services/webhooks/client/components/table";

import type { Scope } from "@/services/admin/client/schema";
import type { Html } from "effect/ui/html";

export const page = <M>(h: Html.H<M>, props: typeof Scope.Type) => Webhooks(h, { props });
