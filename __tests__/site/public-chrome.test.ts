/** @jest-environment node */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { usePathname } from "next/navigation";
import { Layout } from "@/components/layout";
import { PUBLIC_ROUTES } from "@/lib/site/public-routes";

// Render the actual shell without mounting auth effects or needing a router.
jest.mock("next/navigation", () => ({ usePathname: jest.fn() }));
jest.mock("@/lib/i18n/language-context", () => ({ useLanguage: () => ({ language: "en" }) }));
jest.mock("@/utils/supabase/client", () => ({ createClient: jest.fn() }));
jest.mock("@/components/main-nav", () => ({ MainNav: () => "legacy-main-nav" }));
jest.mock("@/components/user-nav", () => ({ UserNav: () => "legacy-user-nav" }));

const chrome = "components/site/SiteChrome.tsx";
const sectionHeadings = new Set([
  // The terms dialog's title and button row belong to the modal.
  "components/ui/dialog.tsx#DialogHeader",
  "components/ui/dialog.tsx#DialogFooter",
  // The slide-out panel's heading and action row are internal to the panel.
  "components/ui/sheet.tsx#SheetHeader",
  "components/ui/sheet.tsx#SheetFooter",
  // The signed-in account menu inside SiteNav, not a bar of its own.
  "components/user-nav.tsx#UserNav",
]);

function resolveImport(file: string, specifier: string) {
  if (!/^(?:@|\.\.?)\//.test(specifier)) return;
  const base = specifier.startsWith("@/") ? specifier.slice(2) : join(dirname(file), specifier);
  if (base.split("/").includes("node_modules") || base.endsWith(".css")) return;
  const stem = base.replace(/\.[jt]sx?$/, "");
  return [".ts", ".tsx", "/index.ts", "/index.tsx"].map((suffix) => stem + suffix).find(existsSync);
}

type Module = { imports: string[]; violations: Set<string> };
const cache = new Map<string, Module>();

function inspect(file: string): Module {
  const cached = cache.get(file);
  if (cached) return cached;
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest);
  const imports: string[] = [];
  const violations = new Set<string>();
  function checkName(name?: string) {
    if (
      name &&
      /^[A-Z]/.test(name) &&
      /(?:Nav|Navbar|NavBar|TopBar|Header|Footer)$/.test(name) &&
      !sectionHeadings.has(`${file}#${name}`)
    )
      violations.add(name);
  }
  function addImport(node?: ts.Expression) {
    if (!node || !ts.isStringLiteralLike(node)) return;
    const target = resolveImport(file, node.text);
    if (target) imports.push(target);
  }
  function walk(node: ts.Node) {
    if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly) {
      addImport(node.moduleSpecifier);
    } else if (ts.isExportDeclaration(node) && !node.isTypeOnly) {
      addImport(node.moduleSpecifier);
      if (node.exportClause && ts.isNamedExports(node.exportClause)) {
        for (const spec of node.exportClause.elements) {
          if (!spec.isTypeOnly) {
            checkName(spec.name.text);
            checkName(spec.propertyName?.text);
          }
        }
      }
    } else if (ts.isExportAssignment(node) && ts.isIdentifier(node.expression)) {
      checkName(node.expression.text);
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === "require"))
    ) {
      addImport(node.arguments[0]);
    } else if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      if (ts.isIdentifier(node.tagName) && node.tagName.text === "footer")
        violations.add("<footer>");
    } else if (
      ts.canHaveModifiers(node) &&
      ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      if (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) checkName(node.name?.text);
      if (ts.isVariableStatement(node)) {
        for (const { name } of node.declarationList.declarations) {
          if (ts.isIdentifier(name)) checkName(name.text);
        }
      }
    }
    ts.forEachChild(node, walk);
  }
  walk(source);
  const result = { imports, violations };
  cache.set(file, result);
  return result;
}

function checkGraph(file: string) {
  const roots = [file];
  for (let dir = dirname(file); dir === "app" || dir.startsWith("app/"); dir = dirname(dir)) {
    const layout = join(dir, "layout.tsx");
    // The root layout is the app shell for every route; whether it shows its
    // old header on a public path is checked by rendering it below.
    if (layout !== "app/layout.tsx" && existsSync(layout)) roots.push(layout);
  }
  // Breadth first gives the shortest import chain even with shared modules and cycles.
  const queue = roots.map((root) => [root]);
  const seen = new Set<string>();
  const problems: string[] = [];
  for (const chain of queue) {
    const current = chain[chain.length - 1];
    if (seen.has(current)) continue;
    seen.add(current);
    if (!existsSync(current)) {
      problems.push(`Missing source ${current}`);
      continue;
    }
    const { imports, violations } = inspect(current);
    if (!current.startsWith("components/site/") && violations.size) {
      problems.push(`${chain.join(" → ")} (${[...violations].join(", ")})`);
    }
    for (const target of imports) queue.push([...chain, target]);
  }
  if (!seen.has(chrome)) problems.unshift(`No import of ${chrome} from ${roots.join(" or ")}`);
  return problems;
}

test.each(PUBLIC_ROUTES)("$name ($path) uses one site shell", ({ file, path }) => {
  const problems = checkGraph(file);
  jest.mocked(usePathname).mockReturnValue(path.replace(":first", "example-project"));
  const html = renderToStaticMarkup(createElement(Layout, { children: "page" }));
  if (/<header\b|legacy-(main|user)-nav/.test(html)) {
    problems.push(`app/layout.tsx → components/layout.tsx renders the old header at ${path}`);
  }
  if (problems.length) throw Error(problems.join("\n"));
});
