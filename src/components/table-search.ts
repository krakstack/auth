import { Option, Schema } from "effect";
import { follow } from "@/navigation";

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
