/** Reads each component part's `type Props`, so the API tables cannot drift from the code. */
import { parse } from "@babel/parser";

/** One documented prop. */
export type Prop = {
  name: string;
  type: string;
  required: boolean;
  default?: string;
  description: string;
};
/** The props of one part, and what else it accepts. */
export type Part = { name: string; props: Prop[]; inherits: string[] };

/** Props that mean the same on every part: explained once, then only named. */
export const COMMON: Record<string, string> = {
  for: "names the root when the part sits outside it",
  asChild: "binds the part to its first child",
  debug: "logs state changes to the console, in development builds",
};

const astro = import.meta.glob<string>(
  "../../../../packages/components/src/components/ui/*/*.astro",
  { eager: true, query: "?raw", import: "default" },
);
const scripts = import.meta.glob<string>(
  "../../../../packages/components/src/components/ui/*/*.ts",
  { eager: true, query: "?raw", import: "default" },
);

type Node = {
  type: string;
  start: number;
  end: number;
  // biome-ignore lint/suspicious/noExplicitAny: the parser's nodes are read by shape.
  [key: string]: any;
};

const program = (code: string): Node[] =>
  parse(code, {
    sourceType: "module",
    plugins: ["typescript"],
    errorRecovery: true,
  }).program.body as unknown as Node[];

/** The declaration behind a statement, exported or not. */
const declaration = (node: Node): Node => node.declaration ?? node;

/** Named unions of strings, such as ButtonVariant, so tables list the values. */
const unions = new Map<string, string>();
for (const code of Object.values(scripts))
  for (const node of program(code).map(declaration)) {
    if (node.type !== "TSTypeAliasDeclaration") continue;
    const type = node.typeAnnotation as Node;
    if (type.type !== "TSUnionType") continue;
    if (!type.types.every((t: Node) => t.type === "TSLiteralType")) continue;
    unions.set(
      node.id.name,
      type.types.map((t: Node) => code.slice(t.start, t.end)).join(" | "),
    );
  }

const clean = (text: string) =>
  text.replace(/\s+/g, " ").replace(/^\| /, "").trim();

/** "HTMLAttributes<"a">" and the like, in words. */
function inherited(type: string) {
  const tag = type.match(/HTMLAttributes<"(\w+)">/)?.[1];
  if (tag) return `native <${tag}> attributes`;
  const component = type.match(/ComponentProps<typeof (\w+)>/)?.[1];
  return component ? `${component} props` : clean(type);
}

function read(path: string, source: string): Part {
  const name = path.split("/").at(-1)?.replace(".astro", "") ?? "";
  const front = source.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const body = program(front);
  const slice = (node: Node) => front.slice(node.start, node.end);
  const local = new Map<string, Node>();
  for (const node of body.map(declaration))
    if (node.type === "TSTypeAliasDeclaration")
      local.set(node.id.name, node.typeAnnotation);

  const props = new Map<string, Prop>();
  const inherits: string[] = [];
  const visit = (type: Node) => {
    switch (type.type) {
      case "TSIntersectionType":
      case "TSUnionType":
        for (const part of type.types) visit(part);
        return;
      case "TSParenthesizedType":
        return visit(type.typeAnnotation);
      case "TSTypeReference": {
        const ref = type.typeName.name as string;
        const known = local.get(ref);
        if (known) return visit(known);
        inherits.push(inherited(slice(type)));
        return;
      }
      case "TSTypeLiteral":
        for (const member of type.members as Node[]) {
          if (member.type !== "TSPropertySignature")
            throw new Error(`${path}: cannot document ${slice(member)}`);
          const key = member.key.name ?? member.key.value;
          const annotation = member.typeAnnotation.typeAnnotation as Node;
          const written = clean(slice(annotation));
          const doc = (member.leadingComments as Node[] | undefined)?.at(-1);
          props.set(key, {
            name: key,
            type: unions.get(written) ?? written,
            required: !member.optional,
            description: clean(
              (doc?.value ?? "").replace(/^\*/, "").replace(/\n\s*\*/g, " "),
            ),
          });
        }
        return;
      default:
        throw new Error(`${path}: cannot read Props of kind ${type.type}`);
    }
  };
  const declared = local.get("Props");
  if (declared) visit(declared);

  // Defaults come from `const { size = "sm" } = Astro.props`.
  for (const node of body)
    if (node.type === "VariableDeclaration")
      for (const { id, init } of node.declarations) {
        if (id.type !== "ObjectPattern" || !init) continue;
        if (slice(init) !== "Astro.props") continue;
        for (const property of id.properties as Node[]) {
          const prop = props.get(property.key?.name ?? property.key?.value);
          if (prop && property.value?.type === "AssignmentPattern")
            prop.default = clean(slice(property.value.right));
        }
      }

  for (const key of Object.keys(COMMON))
    if (props.delete(key)) inherits.push(key);

  return { name, props: [...props.values()], inherits };
}

/** One sentence for the common props that these parts take. */
export function note(found: Part[]) {
  const used = Object.entries(COMMON).filter(([key]) =>
    found.some((part) => part.inherits.includes(key)),
  );
  return used.length
    ? `Shared by many parts: ${used.map(([key, text]) => `\`${key}\` ${text}`).join("; ")}.`
    : "";
}

/** Every part of a component, the root first. */
export function parts(component: string): Part[] {
  const root = component.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
  const found = Object.entries(astro)
    .filter(([path]) => path.includes(`/ui/${component}/`))
    .map(([path, source]) => read(path, source))
    .sort(
      (a, b) =>
        Number(b.name === root) - Number(a.name === root) ||
        a.name.localeCompare(b.name),
    );
  if (!found.length) throw new Error(`No component "${component}"`);
  return found;
}
