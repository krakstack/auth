import { BrowserOtlp } from "@krak-stack/registry/opentelemetry/browser";
import { BrowserEvents } from "@krak-stack/registry/events/browser";
import { BrowserWebVitals } from "@krak-stack/registry/opentelemetry/web-vitals";
import { Layer } from "effect";

export const telemetry = Layer.mergeAll(
  BrowserEvents.layer({ requireConsent: false }),
  BrowserWebVitals.layer({ requireConsent: false }),
).pipe(Layer.provideMerge(BrowserOtlp.layer({ serviceName: "krakstack-auth-web" })));
