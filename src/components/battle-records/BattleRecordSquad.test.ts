import { readFileSync } from "node:fs";
import ts from "typescript";
import { compileScript, parse } from "vue/compiler-sfc";
import type { MemberCheck } from "@/utils/battleRecordCompatibility";

jest.mock("./BattleRecordOperator.vue", () => () => null);
jest.mock("@iconify/vue", () => ({ Icon: () => null }));

class TestElement extends EventTarget {
  children: TestElement[] = [];
  attributes = new Map<string, string>();
  setAttribute = this.attributes.set.bind(this.attributes);
  removeAttribute = this.attributes.delete.bind(this.attributes);
  insertBefore(child: TestElement) {
    this.children.push(child);
  }
  get textContent(): string {
    return this.children.map((child) => child.textContent).join("");
  }
}

let Squad: ReturnType<typeof loadSquad>;
beforeAll(() => {
  Object.assign(globalThis, {
    window: {},
    document: {
      createElement: () => new TestElement(),
      createComment: () => ({ textContent: "" }),
      createTextNode: (textContent: string) => ({ textContent }),
    },
    Element: TestElement,
    HTMLElement: TestElement,
    SVGElement: class {},
  });
  Squad = loadSquad();
});

afterAll(() => {
  for (const key of ["window", "document", "Element", "HTMLElement", "SVGElement"])
    Reflect.deleteProperty(globalThis, key);
});

// Jest only transforms TypeScript in this project.
function loadSquad() {
  const path = require.resolve("./BattleRecordSquad.vue");
  const { descriptor, errors } = parse(readFileSync(path, "utf8"), { filename: path });
  if (errors.length) throw errors[0];
  const { content } = compileScript(descriptor, { id: "squad", inlineTemplate: true });
  const code = ts.transpile(content, { module: ts.ModuleKind.CommonJS, esModuleInterop: true });
  const exports = {} as typeof import("./BattleRecordSquad.vue");
  new Function("require", "exports", code)(require, exports);
  return exports.default;
}

test.each([
  [["short", "missing", "unknown"], [], "缺 2 人", "练度不足或未拥有 2 人"],
  [["ok"], [], "练度够", "练度够"],
  [["ok", "unknown"], [], "未见不足", "未见不足"],
  [["unknown"], null, "", undefined],
] as const)("编队练度 %j → %s %s", async (statuses, chars, label, ariaLabel) => {
  const { mount } = await import("@vue/test-utils");
  const members = statuses.map((status, index) => ({
    status,
    member: { char_id: String(index) },
  })) as MemberCheck[];
  const wrapper = mount(Squad, {
    props: { comparison: { members, status: "unknown" }, chars: chars && [] },
  });
  const root = wrapper.element as unknown as TestElement;
  const pill = root.children.find((el) => el.attributes?.get("role") === "img");
  expect(root.textContent.trim()).toBe(label);
  if (chars === null) expect(pill).toBeUndefined();
  expect(pill?.attributes.get("aria-label")).toBe(ariaLabel);
  wrapper.unmount();
});
