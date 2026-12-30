import { Schema } from "effect";
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api";

import {
  DeleteUserPayload,
  DeleteOrganizationPayload,
  DeleteUserResponse,
  AdminBanUserPayload,
  AdminStopImpersonatingPayload,
  AdminUserIdPayload,
  AdminUserResponse,
  AuthBadRequest,
  AuthConflict,
  AuthExpectationFailed,
  AuthForbidden,
  AuthInternalServerError,
  AuthInvitation,
  AuthNotFound,
  AuthOrganization,
  AuthSessionResponse,
  AuthStatusResponse,
  AuthSuccessResponse,
  AuthTooManyRequests,
  AuthUnauthorized,
  ChangePasswordPayload,
  ChangePasswordResponse,
  CreateOrganizationPayload,
  DeleteApiKeyPayload,
  FullAuthOrganization,
  GetFullOrganizationQuery,
  GetInvitationQuery,
  GetInvitationResponse,
  GetSessionQuery,
  GetSessionResponse,
  InvitationActionResponse,
  InvitationIdPayload,
  InviteMemberPayload,
  LeaveOrganizationPayload,
  LinkedAccount,
  LinkSocialPayload,
  ListApiKeysQuery,
  ListApiKeysResponse,
  MemberResponse,
  OAuthConsentPayload,
  OAuthPublicClient,
  OAuthPublicClientQuery,
  OAuthRedirectResponse,
  OrganizationImpersonateUserPayload,
  OrganizationImpersonateUserResponse,
  OrganizationInvitationsQuery,
  OrganizationListMembersQuery,
  OrganizationListMembersResponse,
  RemoveMemberPayload,
  RequestPasswordResetPayload,
  RequestPasswordResetResponse,
  ResetPasswordPayload,
  SendVerificationOtpPayload,
  SetActiveOrganizationPayload,
  SignInEmailOtpPayload,
  SignInEmailPayload,
  SignInEmailResponse,
  SignInResponse,
  SignInSocialPayload,
  SignInSsoPayload,
  SsoPublicConfig,
  SsoDiscoveryQuery,
  OrganizationSsoQuery,
  OrganizationSsoSettings,
  OrganizationSsoEnabled,
  OrganizationSsoConnection,
  SignOutPayload,
  SocialRedirectResponse,
  TwoFactorBackupVerifyPayload,
  TwoFactorDisablePayload,
  TwoFactorEnablePayload,
  TwoFactorEnableResponse,
  TwoFactorSendPayload,
  TwoFactorVerifyPayload,
  UnlinkAccountPayload,
  UpdateMemberRolePayload,
  UpdateOrganizationPayload,
  UpdateUserPayload,
  UserInvitationsQuery,
  VerifyEmailOtpPayload,
  VerifyEmailOtpResponse,
} from "./schema.js";

export * from "./schema.js";

const errors = [
  AuthBadRequest,
  AuthUnauthorized,
  AuthForbidden,
  AuthNotFound,
  AuthConflict,
  AuthExpectationFailed,
  AuthTooManyRequests,
  AuthInternalServerError,
] as const;

export const AuthApiGroup = HttpApiGroup.make("auth")
  .add(
    HttpApiEndpoint.get("getSsoConfig", "/sso/config", {
      query: SsoDiscoveryQuery.fields,
      success: SsoPublicConfig,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Get SSO configuration",
        summary: "Get SSO configuration",
        description:
          "Returns the available organization SSO provider, or null.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("getOrganizationSso", "/organization/sso", {
      query: OrganizationSsoQuery.fields,
      success: Schema.NullOr(OrganizationSsoConnection),
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        summary: "Get organization SSO",
        description: "Returns the organization's SSO connection if configured.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("saveOrganizationSso", "/organization/sso", {
      payload: OrganizationSsoSettings,
      success: OrganizationSsoConnection,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        summary: "Save organization SSO",
        description:
          "Stores the supplied provider settings and returns the connection.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("verifyOrganizationSso", "/organization/sso/verify", {
      payload: OrganizationSsoQuery,
      success: OrganizationSsoConnection,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        summary: "Verify organization SSO",
        description:
          "Checks the configured connection and returns its verification status.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post(
      "setOrganizationSsoEnabled",
      "/organization/sso/enabled",
      {
        payload: OrganizationSsoEnabled,
        success: OrganizationSsoConnection,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        summary: "Toggle organization SSO",
        description:
          "Enables or disables sign-in through the configured provider.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("deleteOrganizationSso", "/organization/sso/delete", {
      payload: OrganizationSsoQuery,
      success: AuthSuccessResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        summary: "Delete organization SSO",
        description: "Removes the organization's SSO connection.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("signInSso", "/sign-in/sso", {
      payload: SignInSsoPayload,
      success: SocialRedirectResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Sign in with SSO",
        summary: "Sign in with SSO",
        description: "Starts organization SSO for an existing member.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("deleteUser", "/delete-user", {
      payload: DeleteUserPayload,
      success: DeleteUserResponse,
      error: [
        AuthBadRequest,
        AuthUnauthorized,
        AuthForbidden,
        AuthNotFound,
        AuthInternalServerError,
      ],
    }).annotateMerge(
      OpenApi.annotations({
        summary: "Delete user",
        description: "Requests deletion of the signed-in user's account.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("getSession", "/get-session", {
      query: GetSessionQuery.fields,
      success: GetSessionResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Get session",
        summary: "Get session",
        description: "Returns the current browser session.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("signOut", "/sign-out", {
      payload: SignOutPayload,
      success: AuthSuccessResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Sign out",
        summary: "Sign out",
        description: "Ends the current browser session.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("updateUser", "/update-user", {
      payload: UpdateUserPayload,
      success: AuthStatusResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Update user",
        summary: "Update user",
        description: "Updates the current user profile.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("signInEmail", "/sign-in/email", {
      payload: SignInEmailPayload,
      success: SignInEmailResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Sign in with email",
        summary: "Sign in with email",
        description: "Signs in with an email address and password.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("signInEmailOtp", "/sign-in/email-otp", {
      payload: SignInEmailOtpPayload,
      success: SignInResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Sign in with email OTP",
        summary: "Sign in with email OTP",
        description: "Signs in with an email one-time code.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("signInSocial", "/sign-in/social", {
      payload: SignInSocialPayload,
      success: SocialRedirectResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Sign in with social provider",
        summary: "Sign in with social provider",
        description: "Starts a social sign-in flow.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post(
      "sendVerificationOtp",
      "/email-otp/send-verification-otp",
      {
        payload: SendVerificationOtpPayload,
        success: AuthSuccessResponse,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "Send verification OTP",
        summary: "Send verification OTP",
        description: "Sends an email one-time code.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("verifyEmailOtp", "/email-otp/verify-email", {
      payload: VerifyEmailOtpPayload,
      success: VerifyEmailOtpResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Verify email OTP",
        summary: "Verify email OTP",
        description: "Verifies an email with a one-time code.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("requestPasswordReset", "/request-password-reset", {
      payload: RequestPasswordResetPayload,
      success: RequestPasswordResetResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Request password reset",
        summary: "Request password reset",
        description: "Sends a password reset link.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("resetPassword", "/reset-password", {
      payload: ResetPasswordPayload,
      success: AuthStatusResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Reset password",
        summary: "Reset password",
        description: "Sets a password using a reset token.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("changePassword", "/change-password", {
      payload: ChangePasswordPayload,
      success: ChangePasswordResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Change password",
        summary: "Change password",
        description: "Changes the current user's password.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("listAccounts", "/list-accounts", {
      success: Schema.Array(LinkedAccount),
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "List accounts",
        summary: "List accounts",
        description: "Lists accounts linked to the user.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("linkSocial", "/link-social", {
      payload: LinkSocialPayload,
      success: SocialRedirectResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Link social account",
        summary: "Link social account",
        description: "Links a social provider account.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("unlinkAccount", "/unlink-account", {
      payload: UnlinkAccountPayload,
      success: AuthStatusResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Unlink account",
        summary: "Unlink account",
        description: "Removes a linked account.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("twoFactorSendOtp", "/two-factor/send-otp", {
      payload: TwoFactorSendPayload,
      success: AuthStatusResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Send two-factor OTP",
        summary: "Send two-factor OTP",
        description: "Sends a two-factor email code.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("twoFactorVerifyOtp", "/two-factor/verify-otp", {
      payload: TwoFactorVerifyPayload,
      success: SignInResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Verify two-factor OTP",
        summary: "Verify two-factor OTP",
        description: "Verifies a two-factor email code.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("twoFactorVerifyTotp", "/two-factor/verify-totp", {
      payload: TwoFactorVerifyPayload,
      success: SignInResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Verify TOTP",
        summary: "Verify TOTP",
        description: "Verifies a time-based one-time code.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post(
      "twoFactorVerifyBackupCode",
      "/two-factor/verify-backup-code",
      {
        payload: TwoFactorBackupVerifyPayload,
        success: SignInResponse,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "Verify backup code",
        summary: "Verify backup code",
        description: "Verifies a two-factor backup code.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("twoFactorEnable", "/two-factor/enable", {
      payload: TwoFactorEnablePayload,
      success: TwoFactorEnableResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Enable two-factor",
        summary: "Enable two-factor",
        description: "Starts two-factor enrollment.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("twoFactorDisable", "/two-factor/disable", {
      payload: TwoFactorDisablePayload,
      success: AuthStatusResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Disable two-factor",
        summary: "Disable two-factor",
        description: "Disables two-factor authentication.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("organizationList", "/organization/list", {
      success: Schema.Array(AuthOrganization),
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "List organizations",
        summary: "List organizations",
        description: "Lists the user's organizations.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get(
      "organizationGetFull",
      "/organization/get-full-organization",
      {
        query: GetFullOrganizationQuery.fields,
        success: Schema.NullOr(FullAuthOrganization),
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "Get full organization",
        summary: "Get full organization",
        description: "Returns an organization with membership data.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("organizationSetActive", "/organization/set-active", {
      payload: SetActiveOrganizationPayload,
      success: Schema.NullOr(AuthOrganization),
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Set active organization",
        summary: "Set active organization",
        description: "Changes the session's active organization.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("organizationCreate", "/organization/create", {
      payload: CreateOrganizationPayload,
      success: AuthOrganization,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Create organization",
        summary: "Create organization",
        description: "Creates an organization.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("organizationDelete", "/organization/delete", {
      payload: DeleteOrganizationPayload,
      success: AuthOrganization,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Delete organization",
        summary: "Delete organization",
        description:
          "Permanently deletes an organization owned by the current user. Personal organizations are protected.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("organizationUpdate", "/organization/update", {
      payload: UpdateOrganizationPayload,
      success: AuthOrganization,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Update organization",
        summary: "Update organization",
        description: "Updates an organization.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get(
      "organizationListUserInvitations",
      "/organization/list-user-invitations",
      {
        query: UserInvitationsQuery.fields,
        success: Schema.Array(AuthInvitation),
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "List user invitations",
        summary: "List user invitations",
        description: "Lists organization invitations for the user.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get(
      "organizationListMembers",
      "/organization/list-members",
      {
        query: OrganizationListMembersQuery.fields,
        success: OrganizationListMembersResponse,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "List organization members",
        summary: "List organization members",
        description: "Lists members of an organization.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post(
      "organizationInviteMember",
      "/organization/invite-member",
      {
        payload: InviteMemberPayload,
        success: AuthInvitation,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "Invite member",
        summary: "Invite member",
        description: "Creates an organization invitation.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post(
      "organizationUpdateMemberRole",
      "/organization/update-member-role",
      {
        payload: UpdateMemberRolePayload,
        success: MemberResponse.fields.member,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "Update member role",
        summary: "Update member role",
        description: "Updates an organization member's role.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post(
      "organizationRemoveMember",
      "/organization/remove-member",
      {
        payload: RemoveMemberPayload,
        success: MemberResponse,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "Remove member",
        summary: "Remove member",
        description: "Removes an organization member.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("organizationLeave", "/organization/leave", {
      payload: LeaveOrganizationPayload,
      success: MemberResponse.fields.member,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Leave organization",
        summary: "Leave organization",
        description: "Removes the current user's membership.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get(
      "organizationListInvitations",
      "/organization/list-invitations",
      {
        query: OrganizationInvitationsQuery.fields,
        success: Schema.Array(AuthInvitation),
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "List organization invitations",
        summary: "List organization invitations",
        description: "Lists invitations for an organization.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get(
      "organizationGetInvitation",
      "/organization/get-invitation",
      {
        query: GetInvitationQuery.fields,
        success: GetInvitationResponse,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "Get invitation",
        summary: "Get invitation",
        description: "Returns an organization invitation.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post(
      "organizationAcceptInvitation",
      "/organization/accept-invitation",
      {
        payload: InvitationIdPayload,
        success: InvitationActionResponse,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "Accept invitation",
        summary: "Accept invitation",
        description: "Accepts an organization invitation.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post(
      "organizationRejectInvitation",
      "/organization/reject-invitation",
      {
        payload: InvitationIdPayload,
        success: InvitationActionResponse,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "Reject invitation",
        summary: "Reject invitation",
        description: "Rejects an organization invitation.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post(
      "organizationCancelInvitation",
      "/organization/cancel-invitation",
      {
        payload: InvitationIdPayload,
        success: AuthInvitation,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "Cancel invitation",
        summary: "Cancel invitation",
        description: "Cancels an organization invitation.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("apiKeyList", "/api-key/list", {
      query: ListApiKeysQuery.fields,
      success: ListApiKeysResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "List API keys",
        summary: "List API keys",
        description: "Lists user or organization API keys.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("apiKeyDelete", "/api-key/delete", {
      payload: DeleteApiKeyPayload,
      success: AuthSuccessResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Delete API key",
        summary: "Delete API key",
        description: "Deletes an API key.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("adminBanUser", "/admin/ban-user", {
      payload: AdminBanUserPayload,
      success: AdminUserResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Ban user",
        summary: "Ban user",
        description: "Bans a user.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("adminUnbanUser", "/admin/unban-user", {
      payload: AdminUserIdPayload,
      success: AdminUserResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Unban user",
        summary: "Unban user",
        description: "Removes a user ban.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("adminImpersonateUser", "/admin/impersonate-user", {
      payload: AdminUserIdPayload,
      success: AuthSessionResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Impersonate user",
        summary: "Impersonate user",
        description: "Starts a user impersonation session.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post(
      "adminStopImpersonating",
      "/admin/stop-impersonating",
      {
        payload: AdminStopImpersonatingPayload,
        success: AuthSessionResponse,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "Stop impersonating",
        summary: "Stop impersonating",
        description: "Restores the administrator session.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post(
      "organizationImpersonateUser",
      "/organization/impersonate-user",
      {
        payload: OrganizationImpersonateUserPayload,
        success: OrganizationImpersonateUserResponse,
        error: errors,
      },
    ).annotateMerge(
      OpenApi.annotations({
        title: "Organization impersonate user",
        summary: "Organization impersonate user",
        description: "Creates an organization-scoped impersonation session.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("oauthConsent", "/oauth2/consent", {
      headers: Schema.Struct({
        "x-oauth-consent-organization": Schema.optionalKey(Schema.String),
      }),
      payload: OAuthConsentPayload,
      success: OAuthRedirectResponse,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "OAuth consent",
        summary: "OAuth consent",
        description: "Accepts or denies an OAuth authorization request.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.get("oauthPublicClient", "/oauth2/public-client", {
      query: OAuthPublicClientQuery.fields,
      success: OAuthPublicClient,
      error: errors,
    }).annotateMerge(
      OpenApi.annotations({
        title: "Get OAuth public client",
        summary: "Get OAuth public client",
        description: "Returns public OAuth client details.",
      }),
    ),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "Authentication",
      description: "Owned browser authentication HTTP contract.",
    }),
  );
