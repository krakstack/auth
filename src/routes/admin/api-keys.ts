import { KeySquare as Icon } from "@krak-stack/registry/lucide-effect";
import { m } from "@/paraglide/messages";
import { Keys } from "@/services/admin/client/components/keys";

import type { Scope } from "@/services/admin/client/schema";
import type { Html } from "effect/ui/html";

export const page = <M>(h: Html.H<M>, props: typeof Scope.Type) => Keys(h, { props });

export const navigation = { label: m.sidebar_nav_api_keys, icon: Icon };
