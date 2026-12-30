import { expect, it } from "@effect/vitest";
import { Effect, Schema } from "effect";
import { Html, HtmlServer } from "effect/ui/html";
import { ViewButton } from "./table-view";

const Controls = Html.component({
  name: "TableControlsTest",
  props: Schema.Struct({ locale: Schema.String }),
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: () => null,
  view: (h) => {
    const fields = [{ id: "project", label: "Project" }];
    return h.div.children(
      ViewButton(h, {
        props: {
          locale: h.props.locale,
          sortFields: fields,
          visibleFields: fields,
          value: { view: "table", grouping: [], visibility: {} },
        },
        onEmit: { Changed: () => undefined },
      }),
    );
  },
});

it.each([
  ["en", "Sort by", "Columns"],
  ["fr", "Trier par", "Colonnes"],
])("renders separate %s sort and visibility menus", async (locale, sort, columns) => {
  const { html, failures } = await Effect.runPromise(HtmlServer.renderToHtml(Controls, { locale }));
  expect(failures).toEqual([]);
  expect(html).toContain(`aria-label="${sort}"`);
  expect(html).toContain(`aria-label="${columns}"`);
});
