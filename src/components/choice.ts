import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { Select } from "effect/ui/kit";
import {
  SelectTrigger,
  SelectIcon,
  SelectItem,
  SelectItemText,
  SelectPopup,
  SelectPositioner,
  SelectValue,
} from "./effectcn/select";

const Events = UiSchema.TaggedEnum({ Picked: { value: Schema.String } });
const Message = UiSchema.TaggedEnum({
  Open: { open: Schema.Boolean },
  Picked: { value: Schema.String },
});
const Choice = Html.component({
  name: "Choice",
  props: Schema.Struct({
    label: Schema.String,
    hideLabel: Schema.Boolean,
    value: Schema.String,
    items: Schema.Array(Schema.Struct({ label: Schema.String, value: Schema.String })),
  }),
  model: Schema.Boolean,
  message: Message,
  events: Events,
}).make({
  init: () => false,
  update: {
    Open: (_, { open }) => open,
    Picked: ($, { value }) => $.set(false).emit(Events.Picked({ value })),
  },
  view: (h, open) => {
    const { label, value, items } = h.props;
    return Select(h, {
      props: { open, items, value, alignItemWithTrigger: false, sideOffset: 4 },
      onEmit: {
        RequestedOpen: () => Message.Open({ open: true }),
        RequestedClose: () => Message.Open({ open: false }),
        Picked: ({ value }) => (typeof value === "string" ? Message.Picked({ value }) : undefined),
        Settled: () => undefined,
      },
      view: (select) =>
        h.div.class("min-w-0 grid gap-3 text-sm").children(
          !h.props.hideLabel && h.span.class("font-medium leading-snug").children(label),
          SelectTrigger(h, select, { class: "h-9 min-w-0 w-full text-sm" })
            .attr("aria-label", label)
            .children(
              SelectValue(h, select).children(items.find((item) => item.value === value)?.label),
              SelectIcon(h, select),
            ),
          SelectPositioner(h, select)
            .class("overflow-visible border-0 bg-transparent p-0")
            .children(
              SelectPopup(h, select, { class: "min-w-36 shadow-md" }).children(
                items.map((item) =>
                  SelectItem(h, select, { value: item.value }).children(
                    SelectItemText(h, select).children(item.label),
                  ),
                ),
              ),
            ),
        ),
    });
  },
});
export const choice = <M, T extends string>(
  h: Html.H<M>,
  label: string,
  value: T,
  items: readonly { value: T; label: string }[],
  change: (value: T) => M,
  key = label,
  hideLabel = false,
) =>
  Choice(h, {
    key,
    props: { label, value, items, hideLabel },
    onEmit: {
      Picked: ({ value }) => {
        const item = items.find((item) => item.value === value);
        return item && change(item.value);
      },
    },
  });
