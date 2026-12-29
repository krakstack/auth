import { m } from "@/paraglide/messages";
import {
  type OAuthClientAdmin,
  type OAuthClientCreated,
  type CreateOAuthClientPayload,
  type UpdateOAuthClientPayload,
} from "../schema";

export type OAuthClientFormSaved = OAuthClientAdmin | OAuthClientCreated;

type OAuthClientFormValues = {
  name: string;
  projectId: string;
  redirectUris: string;
  scope: readonly string[];
};

const defaultScope = ["openid", "profile", "email"];

const parseList = (value: string) =>
  value
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);

const redirectUrisFromValue = (value: string): [string, ...string[]] => {
  const redirectUris = parseList(value);
  const firstRedirectUri = redirectUris[0];

  if (!firstRedirectUri) {
    throw new Error(m.admin_field_redirect_uris_description());
  }

  return [firstRedirectUri, ...redirectUris.slice(1)];
};

export const valuesToPayload = (value: OAuthClientFormValues, projectId?: string) => {
  return {
    name: value.name.trim() || undefined,
    projectId: projectId ?? (value.projectId || null),
    redirectUris: redirectUrisFromValue(value.redirectUris),
    scope: value.scope.length ? value.scope.join(" ") : defaultScope.join(" "),
  } satisfies UpdateOAuthClientPayload;
};

export const valuesToCreatePayload = (value: OAuthClientFormValues, projectId?: string) => {
  return {
    ...valuesToPayload(value, projectId),
    scope: value.scope.length ? value.scope.join(" ") : defaultScope.join(" "),
  } satisfies CreateOAuthClientPayload;
};
