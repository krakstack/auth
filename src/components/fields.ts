import type { Html } from "effect/ui/html";
import { Loading } from "@krak-stack/registry/loading/html";
import { Input, inputVariants } from "./effectcn/input";
import { Button } from "./effectcn/button";
import { m } from "@/paraglide/messages";
import { Schema } from "effect";

export const Status = Schema.Literals(["idle", "saving", "saved", "failed"]);
export const field = <M>(
  h: Html.H<M>,
  label: string,
  value: string,
  change: (value: string) => M,
  options: {
    multiline?: boolean;
    placeholder?: string;
    disabled?: boolean;
    invalid?: boolean;
  } = {},
) =>
  h.label.class("grid gap-3 min-w-0 text-sm leading-snug font-medium").children(
    label,
    options.multiline
      ? h.textarea
          .class(inputVariants({ class: "min-h-24 py-2 text-sm" }))
          .disabled(options.disabled ?? false)
          .attr("aria-invalid", options.invalid ? "true" : undefined)
          .value(value)
          .attr("placeholder", options.placeholder)
          .on("input", ({ value }) => change(value))
      : Input(h, {
          class: "h-9 text-sm",
          props: { value, disabled: options.disabled },
          onUpdate: ({ value }) => change(value),
        })
          .attr("placeholder", options.placeholder)
          .attr("aria-invalid", options.invalid ? "true" : undefined),
  );
export const toggle = <M>(h: Html.H<M>, label: string, value: boolean, message: M) =>
  h.label
    .class("flex gap-2 items-center text-sm leading-snug font-medium")
    .children(
      h.input
        .class("size-4 accent-primary")
        .attr("type", "checkbox")
        .checked(value)
        .on("change", message),
      label,
    );
export const submit = <M>(
  h: Html.H<M>,
  label: string,
  status: typeof Status.Type,
  disabled = false,
) =>
  h.div.class("flex items-center gap-3").children(
    Button(h, {
      class: "h-9 text-sm px-2.5",
      props: { type: "submit", disabled: disabled || status === "saving" },
      loading: status === "saving",
    }).children(label),
    status === "failed" &&
      h.span.attr("role", "alert").class("text-destructive").children(m.site_error()),
    status === "saved" && h.span.attr("role", "status").children(m.site_saved()),
  );
export const failed = <M>(h: Html.H<M>, label: string) =>
  h.p
    .attr("role", "alert")
    .children(
      label,
      " ",
      h.a
        .class("underline")
        .attr("href", location.href)
        .attr("rel", "external")
        .children(m.site_retry()),
    );
export const loading = <M>(h: Html.H<M>) => Loading(h, { props: { variant: "centered" } });
