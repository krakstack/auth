import { m } from "@/paraglide/messages";
import { Dashboard } from "@/services/admin/client/components/dashboard";

import type { Html } from "effect/ui/html";
import type { ProjectScope } from "@/services/admin/client/schema";

export const page = <M>(h: Html.H<M>, props: typeof ProjectScope.Type) => Dashboard(h, { props });
export const label = m.admin_dashboard;
