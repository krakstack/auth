import type { Html } from "effect/ui/html";
import { DataTable as Table } from "./data-table";

// The registry's audit and delivery tables don't expose virtualization options.
export const DataTable = <M>(h: Html.H<M>, options: Parameters<typeof Table<M>>[1]) =>
  Table(h, {
    ...options,
    props: {
      ...options.props,
      className: "grow grid-rows-[auto_1fr_auto]",
      features: { ...options.props.features, virtualization: false },
    },
  });
