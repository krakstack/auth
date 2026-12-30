import {
  ViewButton as ViewMenu,
  type ViewButtonProps,
  type ViewAction,
} from "@krak-stack/registry/view/html";
import { ChevronsUpDown, ListFilter } from "@krak-stack/registry/lucide-effect";
import type { Html } from "effect/ui/html";

// Keep the two table controls on the registry's single, controlled view state.
export const ViewButton = <M>(
  h: Html.H<M>,
  {
    props,
    onEmit,
  }: {
    props: ViewButtonProps;
    onEmit: {
      Changed: (event: { readonly _tag: "Changed"; readonly action: ViewAction }) => M | undefined;
    };
  },
) => {
  if (props.layouts?.length || props.groupFields?.length) return ViewMenu(h, { props, onEmit });
  const fr = props.locale === "fr";
  const control = (sort: boolean, label: string) =>
    ViewMenu(h, {
      key: sort ? "sort" : "columns",
      props: {
        ...props,
        value: {
          ...props.value,
          sort: sort ? props.value.sort : [],
          visibility: sort ? {} : props.value.visibility,
        },
        customTrigger: true,
        sortFields: sort ? (props.sortFields ?? []) : [],
        visibleFields: sort ? [] : (props.visibleFields ?? []),
        labels: { ...props.labels, view: label },
      },
      slots: {
        trigger: [
          (sort ? ChevronsUpDown : ListFilter)(h, { size: 16 }),
          h.span.class("hidden sm:inline").children(label),
        ],
      },
      onEmit,
    });
  return [control(true, fr ? "Trier par" : "Sort by"), control(false, fr ? "Colonnes" : "Columns")];
};
