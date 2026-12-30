import { Schema, Struct } from "effect";
import { Route } from "effect/ui";

const locale = Schema.Literals(["en", "fr"]);
const params = { locale };
const project = { locale, projectId: Schema.NonEmptyString };
const redirects = locale.literals.flatMap((locale) => [
  Route.redirect(`/${locale}/admin/oauth/clients`, () => ({
    _tag: "Projects", params: { locale }, search: {},
  })),
  Route.redirect(`/${locale}/admin/webhooks/:projectId`, ({ projectId }) => ({
    _tag: "Deliveries", params: { locale, projectId }, search: {},
  })),
]);

export const SiteRoute = Route.union({
  Home: Route.make("/:locale/", { params }),
  Docs: Route.make("/:locale/docs", { params }),
  Article: Route.make("/:locale/docs/*", { params }),
  SignIn: Route.make("/:locale/sign-in", { params }),
  Verify: Route.make("/:locale/verify-email", { params }),
  Reset: Route.make("/:locale/reset-password", { params }),
  Consent: Route.make("/:locale/consent", { params }),
  TwoFactor: Route.make("/:locale/2fa", { params }),
  Previews: Route.make("/:locale/previews", { params }),
  Dashboard: Route.make("/:locale/admin", { params }),
  Projects: Route.make("/:locale/admin/projects", { params }),
  Project: Route.make("/:locale/admin/projects/:projectId", { params: project }),
  Settings: Route.make("/:locale/admin/projects/:projectId/settings", { params: project }),
  ProjectDomains: Route.make("/:locale/admin/projects/:projectId/domains", { params: project }),
  Clients: Route.make("/:locale/admin/projects/:projectId/oauth-clients", { params: project }),
  Deliveries: Route.make("/:locale/admin/projects/:projectId/webhooks", { params: project }),
  Domains: Route.make("/:locale/admin/domains", { params }),
  Webhooks: Route.make("/:locale/admin/webhooks", { params }),
  Keys: Route.make("/:locale/admin/api-keys", { params }),
  Users: Route.make("/:locale/admin/users", { params }),
  Organizations: Route.make("/:locale/admin/organizations", { params }),
  Audit: Route.make("/:locale/admin/audit", { params }),
}, ...redirects);
export type SiteRoute = typeof SiteRoute.Type;
// The browser subset omits redirects so old links still go through HTTP.
export const BrowserRoutes = SiteRoute.subset(
  Struct.keys(SiteRoute.routes).filter((tag) => tag !== "Previews" || import.meta.env.DEV),
);
export const AuthRoutes = SiteRoute.subset(["SignIn", "Verify", "Reset", "Consent", "TwoFactor"]);
export const ProjectRoutes = SiteRoute.subset([
  "Project",
  "Settings",
  "ProjectDomains",
  "Clients",
  "Deliveries",
]);
export const AdminRoutes = SiteRoute.subset([
  "Dashboard",
  "Projects",
  "Keys",
  "Users",
  "Organizations",
  "Domains",
  "Webhooks",
  "Audit",
  "Project",
  "Settings",
  "ProjectDomains",
  "Clients",
  "Deliveries",
]);
export const publicRoute = (route: SiteRoute) =>
  route._tag === "Home" || route._tag === "Docs" || route._tag === "Article";
export const docsRequest = (route: SiteRoute) =>
  route._tag === "Docs" || route._tag === "Article"
    ? { locale: route.params.locale, ...(route._tag === "Article" && { slug: route.params["*"] }) }
    : undefined;
