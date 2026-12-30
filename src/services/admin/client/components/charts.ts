import type { Html } from "effect/ui/html";
import { Chart } from "@krak-stack/registry/charts/html";
import { springChartMotion } from "@krak-stack/registry/charts/motion";
import { areaY, barY, defineChart, group } from "@tanstack/charts";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleOrdinal } from "@tanstack/charts/scales/ordinal";
import { scalePoint } from "@tanstack/charts/scales/point";
import { tooltip } from "@tanstack/charts/tooltip";
import type { ProjectConnections } from "@krak-stack/auth/admin";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

const yAxis = (rows: readonly { count: number }[]) => {
  const max = Math.ceil(Math.max(0, ...rows.map(({ count }) => count)) * 1.1);
  const scale = scaleLinear().domain([0, Math.max(1, max)]);
  return {
    scale,
    grid: true,
    axis: { line: false, ticks: { size: 0, values: scale.ticks(5).filter(Number.isInteger) } },
  };
};

export const trend = <M>(
  h: Html.H<M>,
  title: string,
  label: string,
  data: readonly { date: string; count: number }[],
) => {
  const day = new Intl.DateTimeFormat(getLocale(), {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return Chart(h, {
    ariaLabel: title,
    height: 260,
    renderer: springChartMotion,
    definition: defineChart({
      marks: [
        areaY(data, {
          x: "date",
          y1: 0,
          y2: "count",
          key: "date",
          fill: "var(--chart-1)",
          fillOpacity: 0.2,
          stroke: "var(--chart-1)",
          strokeWidth: 2,
        }),
      ],
      scales: {
        x: {
          scale: scalePoint<string>,
          grid: false,
          axis: {
            line: false,
            ticks: { size: 0, padding: 10, format: (value) => day.format(new Date(String(value))) },
          },
        },
        y: yAxis(data),
      },
      tooltip: {
        use: tooltip,
        items: [{ channel: "y", label, text: (p) => p.datum.count.toLocaleString() }],
      },
    }),
  }).class("text-muted-foreground min-h-[260px] w-full text-xs");
};

export const connections = <M>(
  h: Html.H<M>,
  projects: readonly (typeof ProjectConnections.Type)[],
) => {
  const users = m.admin_project_connections_users();
  const organizations = m.admin_project_connections_organizations();
  const rows = projects.flatMap((project) => [
    { ...project, connectionType: users, count: project.users },
    { ...project, connectionType: organizations, count: project.organizations },
  ]);
  return Chart(h, {
    ariaLabel: m.admin_project_connections_chart_title(),
    height: 300,
    renderer: springChartMotion,
    definition: defineChart({
      marks: [
        barY(rows, {
          x: "projectName",
          y: "count",
          z: "connectionType",
          color: "connectionType",
          key: (row) => `${row.projectId}:${row.connectionType}`,
          layout: group(),
          radius: 4,
        }),
      ],
      scales: {
        x: {
          scale: scaleBand<string>()
            .domain(projects.map((p) => p.projectName))
            .padding(0.1),
          grid: false,
          axis: { line: false, ticks: { size: 0, padding: 10 }, tickLabels: { thin: false } },
        },
        y: yAxis(rows),
      },
      color: {
        scale: scaleOrdinal<string, string>()
          .domain([users, organizations])
          .range(["var(--chart-1)", "oklch(0.78 0.09 72)"]),
      },
      focus: "group-x",
      tooltip,
    }),
  }).class("text-muted-foreground min-h-[300px] w-full text-xs");
};
