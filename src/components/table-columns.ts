import type { DataTableCellRenderer } from "@krak-stack/registry/data-table/html";
import { Pencil, Trash2 } from "@krak-stack/registry/lucide-effect";
import { m } from "@/paraglide/messages";
import { assetUrl } from "@/lib/assets";
import { authBaseUrl } from "@/services/auth/client";

export const reference = (label: string, description: string, logo?: string | null) => ({
  label,
  description,
  imageSrc: assetUrl(logo, authBaseUrl) || null,
});
export const codeCell: DataTableCellRenderer = (h, { value }) =>
  h.code
    .class("text-muted-foreground text-xs whitespace-pre-line")
    .children(typeof value === "string" ? value : "");
export const statusColumn = (id: string, headerName: string, yes: string, no: string) => ({
  id,
  headerName,
  type: "text" as const,
  display: "badge" as const,
  typeOptions: {
    options: [
      { value: "true", label: yes, variant: "default" as const },
      { value: "false", label: no, variant: "secondary" as const },
    ],
  },
});
export const editActions = () => [
  { id: "edit", name: m.admin_action_edit(), icon: Pencil },
  {
    id: "delete",
    name: m.actions_delete(),
    icon: Trash2,
    variant: "destructive" as const,
  },
];
