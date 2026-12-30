import { Option, Schema } from "effect";
import { follow } from "@/navigation";
import { AsyncResult } from "effect/reactivity";
import { DataTableEvents } from "@krak-stack/registry/data-table/html";
import { Query } from "@krak-stack/registry/query";
import { getLocale } from "@/paraglide/runtime";

export const TableSearch = { state: DataTableEvents.cases.StateChanged.fields.state };
export const tableDefaults = (
  result: AsyncResult.AsyncResult<unknown, unknown>,
  exportName?: string,
) => ({
  locale: getLocale(),
  status: { loading: AsyncResult.isInitial(result) || result.waiting },
  rowActivation: true,
  initialState: readSearch(Query, Schema.decodeSync(Query)({})),
  features: {
    search: true,
    pagination: false as const,
    columnVisibility: true,
    ...(exportName && { export: { baseName: exportName, scope: "filteredRows" as const } }),
  },
});

const json = Schema.fromJsonString(Schema.Json);
const decode = Schema.decodeUnknownOption(json);
export const readSearch = <S extends Schema.Top & { readonly DecodingServices: never }>(
  schema: S,
  fallback: S["Type"],
): S["Type"] => {
  const values = Object.fromEntries(
    Array.from(new URLSearchParams(location.search), ([key, value]) => [
      key,
      key === "filters" || key === "sort" ? Option.getOrElse(decode(value), () => value) : value,
    ]),
  );
  return Option.getOrElse(Schema.decodeOption(schema)(values), () => fallback);
};

export const replaceSearch = (values: object) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value != null && value !== "")
      params.set(key, typeof value === "object" ? Schema.encodeSync(json)(value) : String(value));
  }
  const url = new URL(location.href);
  url.search = params.toString();
  return follow(url.href, true);
};
