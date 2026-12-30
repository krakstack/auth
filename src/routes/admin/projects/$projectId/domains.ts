import { m } from "@/paraglide/messages";
import { Domains } from "@/services/domains/client/components/table";

import type { Html } from "effect/ui/html";
import type { ProjectScope } from "@/services/admin/client/schema";

export const page = <M>(h: Html.H<M>, props: typeof ProjectScope.Type) => Domains(h, { props });
export const label = m.domains_title;
