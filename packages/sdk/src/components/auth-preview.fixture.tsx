import { KrakstackProvider } from "@krak-stack/registry/krakstack-provider/react";
import {
  ClientOnly,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  Outlet,
} from "@tanstack/react-router";
import { Suspense, useState, type ReactNode } from "react";
import { AuthProviderView } from "./auth-provider/view.js";
import { m } from "@/paraglide/messages";
import { registerAuthPreview, type AuthPreviewProps } from "./auth-data.fixture.js";
export * from "./auth-data.fixture.js";

const skipCookie = () => {};

type SandboxProps = AuthPreviewProps & {
  signedIn?: boolean;
  allowSignOut?: boolean;
  google?: boolean;
  organizationSwitcher?: boolean;
  path?: string;
  children: ReactNode;
};

export const AuthPreview = (props: SandboxProps) => (
  <ClientOnly
    fallback={
      <p role="status">
        {m.component_docs_loading({}, { locale: props.locale })}
      </p>
    }
  >
    <AuthPreviewSandbox {...props} />
  </ClientOnly>
);

const AuthPreviewSandbox = ({
  locale,
  signedIn = false,
  allowSignOut = false,
  google = false,
  organizationSwitcher = false,
  path = "/demo",
  children,
}: SandboxProps) => {
  const [router] = useState(() => {
    const url = registerAuthPreview(
      locale,
      signedIn,
      allowSignOut,
      google,
      { organizationSwitcher },
    );
    const root = createRootRoute({
      component: () => (
        <AuthProviderView
          baseUrl={url}
          projectId="demo"
          publishProjectContext={skipCookie}
        >
          <Outlet />
        </AuthProviderView>
      ),
    });
    const route = createRoute({
      getParentRoute: () => root,
      path: "$",
      component: () => children,
    });
    return createRouter({
      routeTree: root.addChildren([route]),
      history: createMemoryHistory({ initialEntries: [path] }),
      defaultNotFoundComponent: () => null,
    });
  });
  return (
    <>
      <KrakstackProvider locale={locale} locales={["en", "fr"]}>
        <Suspense
          fallback={
            <p role="status">{m.component_docs_loading({}, { locale })}</p>
          }
        >
          <RouterProvider router={router} />
        </Suspense>
      </KrakstackProvider>
      <p className="text-muted-foreground mt-3 text-xs">
        {m.component_docs_demo_note({}, { locale })}
      </p>
    </>
  );
};
