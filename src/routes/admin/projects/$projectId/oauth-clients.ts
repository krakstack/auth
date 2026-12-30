import { m } from "@/paraglide/messages";
import { Clients } from "@/services/oauth/client/components/table";

import type { Html } from "effect/ui/html";
import type { ProjectScope } from "@/services/admin/client/schema";

export const page = <M>(h: Html.H<M>, props: typeof ProjectScope.Type) => Clients(h, { props });
export const label = m.admin_oauth_clients;
