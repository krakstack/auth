import { History as Icon } from "@krak-stack/registry/lucide-effect";
import { m } from "@/paraglide/messages";
import { Audit } from "@/services/audit/client/components/table";

import type { Scope } from "@/services/admin/client/schema";
import type { Html } from "effect/ui/html";

export const page = <M>(h: Html.H<M>, props: typeof Scope.Type) => Audit(h, { props });

export const navigation = { label: m.audit_title, icon: Icon };
