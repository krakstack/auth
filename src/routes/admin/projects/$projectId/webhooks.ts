import { m } from "@/paraglide/messages";
import { Deliveries } from "@/services/webhooks/client/components/table";

import type { Html } from "effect/ui/html";
import type { ProjectScope } from "@/services/admin/client/schema";

export const page = <M>(h: Html.H<M>, props: typeof ProjectScope.Type) => Deliveries(h, { props });
export const label = m.project_webhook_title;
