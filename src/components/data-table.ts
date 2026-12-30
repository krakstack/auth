import { DataTable as RegistryTable } from "@krak-stack/registry/data-table/html";
import type { Component } from "effect/ui";

// The registry declarations widen table requirements to `any`. The HTML
// tables receive rows from the parent and provide their own UI commands.
export type SelfContainedTable<T> =
  T extends Component.Component<
    infer N,
    infer P,
    infer M,
    infer Msg,
    infer E,
    infer _R,
    infer H,
    infer Q,
    infer S
  >
    ? Component.Component<N, P, M, Msg, E, never, H, Q, S>
    : never;

export const DataTable = RegistryTable as SelfContainedTable<typeof RegistryTable>;
export const tableMessages = {
  en: { search: "Filter results…" },
  fr: { search: "Filtrer les résultats…" },
};
