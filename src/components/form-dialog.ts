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
