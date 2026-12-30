import { LayoutDashboard as Icon } from "@krak-stack/registry/lucide-effect";
import { m } from "@/paraglide/messages";
import { Dashboard } from "@/services/admin/client/components/dashboard";

import type { Scope } from "@/services/admin/client/schema";
import type { Html } from "effect/ui/html";

export const page = <M>(h: Html.H<M>, props: typeof Scope.Type) => Dashboard(h, { props });

export const navigation = { label: m.sidebar_nav_dashboard, icon: Icon, exact: true };
