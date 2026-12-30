import { registerAuthFixtureTransport } from "../../src/components/auth-client-api";
import { registerAuthPreview } from "../../src/components/auth-data.fixture";
import "@/styles.css";

const params = new URLSearchParams(location.search);
const component = params.get("component");

const props = {
  locale: "en",
  customizeAdmin: params.has("customizeAdmin"),
} as const;
const root = document.getElementById("root");
if (!root) throw new Error("Missing auth settings fixture root");

window.addEventListener("capture-auth-write", () => {
  const baseUrl = registerAuthPreview("en", true, false, false, {
    organizationSwitcher: component === "organization",
  });
  registerAuthFixtureTransport(
    baseUrl,
    Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        if (request.method !== "POST") return new Response(null, { status: 404 });
        const target = new URL(new URL(request.url).pathname, location.origin);
        return fetch(target, {
          method: request.method,
          headers: request.headers,
          body: request.body ? await request.text() : null,
        });
      },
      { preconnect: () => {} },
    ),
  );
});

const { mountPreview } =
  component === "organization"
    ? await import("../../src/components/organization-switcher/html.preview")
    : await import("../../src/components/user-button/html.preview");
const controller = new AbortController();
window.addEventListener("pagehide", () => controller.abort(), { once: true });
await mountPreview(props)(root, controller.signal);
