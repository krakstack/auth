import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { Dialog } from "effect/ui/kit";
import {
  DialogBackdrop,
  DialogCloseIcon,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  DialogViewport,
} from "./effectcn/dialog";
import { m } from "@/paraglide/messages";
import { Button } from "./effectcn/button";

export const formDialog = <M, R>(
  h: Html.H<M>,
  title: string,
  description: string,
  close: M,
  content: View.Input<M, R>,
  busy = false,
) =>
  Dialog(h, {
    key: title,
    props: { open: true },
    onEmit: (event) => (event._tag === "RequestedClose" && !busy ? close : undefined),
    view: (parts) =>
      parts
        .portal(h.div)
        ?.children(
          DialogBackdrop(h, parts, { class: "z-50" }),
          DialogViewport(h, parts, { class: "z-50" }).children(
            DialogPopup(h, parts, { class: "max-h-[90vh] max-w-3xl overflow-y-auto" }).children(
              DialogCloseIcon(h, parts, { label: m.actions_cancel(), disabled: busy }),
              DialogHeader(h).children(
                DialogTitle(h, parts).children(title),
                DialogDescription(h, parts).children(description),
              ),
              content,
            ),
          ),
        ) ?? h.span,
  });

export const confirmDelete = <M>(
  h: Html.H<M>,
  description: string,
  confirm: M,
  cancel: M,
  title = m.actions_delete(),
) =>
  formDialog(
    h,
    title,
    description,
    cancel,
    h.div
      .class("flex justify-end gap-2")
      .children(
        Button(h, { variant: "outline", onPress: cancel }).children(m.actions_cancel()),
        Button(h, { variant: "destructive", onPress: confirm }).children(m.actions_delete()),
      ),
  );
