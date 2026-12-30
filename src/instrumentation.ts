import { Config, Effect } from "effect";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  BatchSpanProcessor,
  ConsoleSpanExporter,
  NodeTracerProvider,
  SimpleSpanProcessor,
  type SpanProcessor,
} from "@opentelemetry/sdk-trace-node";

const spanProcessors: SpanProcessor[] = [
  new BatchSpanProcessor(new OTLPTraceExporter()),
];

const exporters = Effect.runSync(Config.String("OTEL_TRACES_EXPORTER").pipe(Config.withDefault("")));
if (exporters.split(",").includes("console")) {
  spanProcessors.push(new SimpleSpanProcessor(new ConsoleSpanExporter()));
}

const provider = new NodeTracerProvider({
  resource: resourceFromAttributes({
    "service.name": Effect.runSync(Config.String("OTEL_SERVICE_NAME").pipe(Config.withDefault("krakstack-auth"))),
  }),
  spanProcessors,
});

provider.register();
