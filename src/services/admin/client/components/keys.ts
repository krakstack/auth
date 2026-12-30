import { editActions, statusColumn } from "@/components/table-columns";
import { DataTable } from "@krak-stack/registry/data-table/html";
import { replaceSearch, tableDefaults, TableSearch } from "@/components/table-search";
import { Badge } from "@/components/effectcn/badge";
import { Plus } from "@krak-stack/registry/lucide-effect";
import { confirmDelete, formDialog } from "@/components/form-dialog";
import { Option, Redacted, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { CopyButton } from "@krak-stack/registry/copy-button/html";
import { SidebarPageHeader } from "@krak-stack/registry/sidebar-layout/html";
import { Scope } from "@/api-client";
import { Button } from "@/components/effectcn/button";
import { field, failed, Status, submit, toggle } from "@/components/fields";
import { m } from "@/paraglide/messages";
import { parseApiKeyReferrers } from "@/services/auth/api-key-referrers";
import {
  CreateServiceKey,
  DeleteApiKey,
  DisableApiKeyRateLimit,
  EnableApiKeyRateLimit,
  KeySecret,
  ListApiKeys,
  ResetApiKeyRateLimit,
  UpdateApiKey,
} from "..";

const Draft = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  enabled: Schema.Boolean,
  rateLimitEnabled: Schema.Boolean,
  max: Schema.String,
  minutes: Schema.String,
  referrers: Schema.String,
});
const Action = Schema.Literals(["delete", "reset", "enable", "disable"]);
const Message = UiSchema.TaggedEnum({
  StateChanged: TableSearch,
  Change: { draft: Draft },
  Edit: { id: Schema.String },
  Save: {},
  Created: { secret: KeySecret },
  Done: {},
  Failed: {},
  Confirm: { id: Schema.String },
  Run: { id: Schema.String, action: Action },
});
const finish = { onSuccess: () => Message.Done(), onFailure: () => Message.Failed() };
const formatWindow = (ms: number | null) => {
  if (!ms) return m.admin_api_key_none();
  const seconds = Math.round(ms / 1000);
  if (seconds % 86400 === 0) return m.admin_api_key_window_days({ count: seconds / 86400 });
  if (seconds % 3600 === 0) return m.admin_api_key_window_hours({ count: seconds / 3600 });
  if (seconds % 60 === 0) return m.admin_api_key_window_minutes({ count: seconds / 60 });
  return m.admin_api_key_window_seconds({ count: seconds });
};
const positive = Schema.decodeUnknownOption(
  Schema.NumberFromString.check(Schema.isFinite(), Schema.isGreaterThan(0)),
);
export const Keys = Html.component({
  name: "ServiceKeys",
  props: Scope,
  restore: false,
  message: Message,
  model: Schema.Struct({
    draft: Schema.optional(Draft),
    secret: Schema.optional(KeySecret),
    confirm: Schema.String,
    status: Status,
  }),
  queries: {
    keys: { query: ListApiKeys, args: ({ props }) => props, restore: false, dropPrevious: true },
  },
}).make({
  init: () => ({ confirm: "", status: "idle" }),
  update: {
    StateChanged: ($, { state }) => $.run(replaceSearch(state)),
    Edit: ($, { id }) => {
      const row = AsyncResult.getOrElse($.queries.keys, () => []).find((item) => item.id === id);
      return $.evolve({
        status: "idle",
        draft: {
          id,
          name: row?.name ?? "",
          enabled: row?.enabled ?? true,
          rateLimitEnabled: row?.rateLimitEnabled ?? true,
          max: row ? String(row.rateLimitMax ?? "") : "10000",
          minutes: row
            ? row.rateLimitTimeWindow
              ? String(row.rateLimitTimeWindow / 60000)
              : ""
            : "1440",
          referrers: row?.referrers.join("\n") ?? "",
        },
      });
    },
    Change: ($, { draft }) => $.evolve({ draft, status: "idle" }),
    Save: ($) => {
      const d = $.model.draft;
      if (!d) return $.model;
      const max = d.max ? positive(d.max) : Option.some(null);
      const minutes = d.minutes ? positive(d.minutes) : Option.some(null);
      const refs = Option.liftThrowable(() =>
        parseApiKeyReferrers(
          d.referrers,
          m.admin_api_key_referrer_error({ referrer: "{referrer}" }),
        ),
      )();
      if (Option.isNone(max) || Option.isNone(minutes) || Option.isNone(refs))
        return $.evolve({ status: "failed" });
      const payload = {
        name: d.name.trim() || null,
        enabled: d.enabled,
        rateLimitEnabled: d.rateLimitEnabled,
        rateLimitMax: max.value,
        rateLimitTimeWindow: minutes.value && minutes.value * 60000,
        referrers: refs.value,
      };
      return $.evolve({ status: "saving" }).run(
        d.id
          ? UpdateApiKey.make({ ...$.props, id: d.id, payload }).pipe(Command.match(finish))
          : CreateServiceKey.make({ payload }).pipe(
              Command.match({ ...finish, onSuccess: (secret) => Message.Created({ secret }) }),
            ),
      );
    },
    Confirm: ($, { id }) => $.evolve({ confirm: id }),
    Run: ($, { id, action }) => {
      const args = { ...$.props, id };
      const request =
        action === "delete"
          ? DeleteApiKey.make(args).pipe(Command.match(finish))
          : action === "reset"
            ? ResetApiKeyRateLimit.make(args).pipe(Command.match(finish))
            : action === "enable"
              ? EnableApiKeyRateLimit.make(args).pipe(Command.match(finish))
              : DisableApiKeyRateLimit.make(args).pipe(Command.match(finish));
      return $.evolve({ status: "saving" }).run(request);
    },
    Created: ($, { secret }) => $.evolve({ secret, status: "saved", draft: undefined }),
    Done: ($) => $.evolve({ status: "idle", draft: undefined, secret: undefined, confirm: "" }),
    Failed: ($) => $.evolve({ status: "failed" }),
  },
  view: (h, model) => {
    const result = h.queries.keys;
    if (AsyncResult.isFailure(result)) return failed(h, m.admin_api_keys_load_error());
    const keys = AsyncResult.getOrElse(result, () => []);
    const { draft: d, secret } = model;
    const action = (label: string, onPress: typeof Message.Type) =>
      Button(h, {
        variant: "outline",
        props: { type: "button", disabled: model.status === "saving" },
        onPress,
      }).children(label);
    return h.section.class("flex min-h-0 flex-1 flex-col gap-6").children(
      SidebarPageHeader(h, {
        props: {
          title: m.admin_api_keys_title(),
          description: m.admin_api_keys_description(),
        },
        slots: {
          actions: Button(h, { onPress: Message.Edit({ id: "" }) }).children(
            Plus(h, { size: 16 }),
            m.admin_create_api_key(),
          ),
        },
      }),
      secret &&
        formDialog(
          h,
          m.admin_api_key_created_title(),
          m.admin_api_key_created_description(),
          Message.Done(),
          h.div
            .class("grid gap-3 rounded border p-4")
            .children(
              h.p.children(m.admin_api_key_warning()),
              h.code.class("break-all").children(Redacted.value(secret)),
              CopyButton(h, { props: { value: secret } }),
              action(m.actions_cancel(), Message.Done()),
            ),
        ),
      d
        ? formDialog(
            h,
            d.id ? m.admin_api_key_edit_title() : m.admin_create_api_key(),
            d.id ? m.admin_api_key_edit_description() : m.admin_api_key_create_description(),
            Message.Done(),
            h.form.on("submit", Message.Save()).children(
              h.fieldset
                .class("max-w-xl grid gap-3")
                .disabled(model.status === "saving")
                .children(
                  field(h, m.admin_api_key_name(), d.name, (name) =>
                    Message.Change({ draft: { ...d, name } }),
                  ),
                  toggle(
                    h,
                    m.admin_api_key_enabled(),
                    d.enabled,
                    Message.Change({ draft: { ...d, enabled: !d.enabled } }),
                  ),
                  toggle(
                    h,
                    m.admin_api_key_rate_limit_enabled(),
                    d.rateLimitEnabled,
                    Message.Change({ draft: { ...d, rateLimitEnabled: !d.rateLimitEnabled } }),
                  ),
                  field(h, m.admin_api_key_max_requests(), d.max, (max) =>
                    Message.Change({ draft: { ...d, max } }),
                  ),
                  field(h, m.admin_api_key_window_minutes_label(), d.minutes, (minutes) =>
                    Message.Change({ draft: { ...d, minutes } }),
                  ),
                  field(
                    h,
                    m.admin_api_key_referrers(),
                    d.referrers,
                    (referrers) => Message.Change({ draft: { ...d, referrers } }),
                    { multiline: true },
                  ),
                  h.small.children(m.admin_api_key_referrers_description()),
                  submit(h, d.id ? m.project_email_save() : m.admin_create_api_key(), model.status),
                  action(m.actions_cancel(), Message.Done()),
                ),
            ),
            model.status === "saving",
          )
        : model.status === "failed" && failed(h, m.admin_api_key_update_error()),
      model.confirm &&
        confirmDelete(
          h,
          keys.find((row) => row.id === model.confirm)?.name ?? model.confirm,
          Message.Run({ id: model.confirm, action: "delete" }),
          Message.Confirm({ id: "" }),
        ),
      DataTable(h, {
        props: {
          ...tableDefaults(result, "api-keys"),
          label: m.admin_api_keys_title(),
          columnDefs: [
            {
              id: "name",
              headerName: m.admin_api_key_name(),
              type: "reference",
              typeOptions: { imageVariant: "none" },
            },
            {
              id: "configId",
              headerName: m.admin_api_key_type(),
              type: "text",
              display: "badge",
              typeOptions: {
                options: (["default", "service", "organization", "user"] as const).map((value) => ({
                  value,
                  label: m[`admin_api_key_type_${value}`](),
                })),
              },
            },
            statusColumn(
              "enabled",
              m.admin_api_key_status(),
              m.admin_api_key_enabled(),
              m.admin_api_key_disabled(),
            ),
            {
              id: "referrers",
              type: "list",
              display: "badge",
              headerName: m.admin_api_key_referrers_column(),
              emptyLabel: m.admin_api_key_referrers_any(),
            },
            {
              id: "rateLimit",
              type: "text",
              headerName: m.admin_api_key_rate_limit(),
              cellRenderer: (h, { row: { cells } }) => {
                if (!cells.limited)
                  return Badge(h, { variant: "secondary" }).children(m.admin_api_key_disabled());
                if (!cells.max)
                  return h.span
                    .class("text-muted-foreground")
                    .children(m.admin_api_key_unlimited());
                const percent = Number(cells.rateLimit);
                return h.div.class("min-w-28 space-y-1 text-muted-foreground text-xs").children(
                  h.div
                    .class("flex justify-between gap-2")
                    .children(
                      h.span.children(`${Number(cells.count)}/${Number(cells.max)}`),
                      h.span.children(`${percent}%`),
                    ),
                  h.div
                    .attrs({
                      role: "progressbar",
                      "aria-label": m.admin_api_key_usage(),
                      "aria-valuemax": "100",
                      "aria-valuemin": "0",
                      "aria-valuenow": String(percent),
                    })
                    .class("bg-muted h-2 overflow-hidden rounded-full")
                    .children(
                      h.div
                        .class("bg-primary h-full rounded-full transition-[width]")
                        .style({ width: `${percent}%` }),
                    ),
                  h.p.children(typeof cells.window === "string" ? cells.window : ""),
                );
              },
            },
            {
              id: "permissions",
              headerName: m.admin_api_key_permissions(),
              type: "list",
              visibleCount: 1,
              emptyLabel: m.admin_api_key_permissions_none(),
            },
            { id: "lastRequest", type: "text", headerName: m.admin_api_key_last_used() },
            { id: "createdAt", type: "text", headerName: m.admin_api_key_created() },
          ],
          rowData: keys.map((row) => ({
            id: row.id,
            label: row.name ?? row.id,
            cells: {
              name: {
                label: row.name ?? m.admin_api_key_unnamed(),
                description: row.start
                  ? m.admin_api_key_starts_with({ start: row.start })
                  : m.admin_api_key_hidden(),
              },
              configId: row.configId,
              enabled: String(row.enabled),
              rateLimit: row.rateLimitMax
                ? Math.min(100, Math.round((row.requestCount * 100) / row.rateLimitMax))
                : 0,
              limited: row.rateLimitEnabled,
              max: row.rateLimitMax,
              count: row.requestCount,
              window: formatWindow(row.rateLimitTimeWindow),
              permissions:
                row.configId === "service" && !Object.keys(row.permissions).length
                  ? [{ value: "all", label: m.admin_api_key_permissions_all() }]
                  : Object.entries(row.permissions).flatMap(([resource, actions]) =>
                      actions.map((action) => ({
                        value: `${resource}:${action}`,
                        label: `${resource}:${action}`,
                      })),
                    ),
              referrers: row.referrers.map((value) => ({ value, label: value })),
              lastRequest: row.lastRequest?.toLocaleString() ?? m.admin_api_key_never(),
              createdAt: row.createdAt.toLocaleDateString(),
            },
            actions: [
              { id: "reset", name: m.admin_api_key_rate_limit_reset() },
              row.rateLimitEnabled
                ? { id: "disable", name: m.admin_api_key_rate_limit_disable() }
                : { id: "enable", name: m.admin_api_key_rate_limit_enable() },
              ...editActions(),
            ],
          })),
        },
        onEmit: (event) => {
          if (event._tag === "StateChanged") return event;
          if (event._tag === "RowActivated") return Message.Edit({ id: event.rowId });
          if (event._tag !== "RowActionRequested") return;
          const { rowId: id, actionId: action } = event;
          if (action === "delete") return Message.Confirm({ id });
          if (Schema.is(Action)(action)) return Message.Run({ id, action });
          return Message.Edit({ id });
        },
      }),
    );
  },
});
