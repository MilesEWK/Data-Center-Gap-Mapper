// Server-render entry for scripts/build-static.mjs: renders any route to plain HTML (no JS needed).
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { PAPERS } from "../src/data";
import { DOMAIN_SLUGS } from "../src/domains";
import { AppRoutes } from "../src/routes";

export function render(path: string): string {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

/** Every page of the site, in reading order. */
export function allPaths(): string[] {
  return [
    "/",
    "/findings?tab=agree",
    "/findings?tab=diverge",
    "/findings?tab=gap",
    "/contradictions",
    ...Object.keys(DOMAIN_SLUGS).map((s) => `/domains/${s}`),
    "/blind-spots",
    "/studies",
    ...PAPERS.map((p) => `/studies/${p.id}`),
    "/methods",
    "/data",
    "/glossary",
  ];
}
