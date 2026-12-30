import { FolderKanban as Icon } from "@krak-stack/registry/lucide-effect";
import { m } from "@/paraglide/messages";
import { Projects } from "@/services/projects/client/components/table";

import type { Scope } from "@/services/admin/client/schema";
import type { Html } from "effect/ui/html";

export const page = <M>(h: Html.H<M>, props: typeof Scope.Type) => Projects(h, { props });

export const navigation = { label: m.sidebar_nav_projects, icon: Icon };
