// Jest runs in Node. Vue captures document when runtime-dom is imported.
class TouchTarget {
  constructor(
    readonly parentElement: TouchTarget | null = null,
    readonly selector = "",
  ) {}
  closest(selector: string): TouchTarget | null {
    return this.selector === selector
      ? this
      : (this.parentElement?.closest(selector) ?? null);
  }
}

afterEach(() => {
  for (const key of ["window", "document", "Element", "SVGElement"])
    Reflect.deleteProperty(globalThis, key);
});

test("从打开的对话框内部起滑不导航，页面左滑正常导航", async () => {
  Object.assign(globalThis, {
    window: Object.assign(new EventTarget(), {
      matchMedia: () => ({ matches: true }),
      getComputedStyle: () => ({}),
    }),
    document: {
      documentElement: { style: {} },
      body: { style: {} },
      createElement: () => ({ insertBefore: jest.fn() }),
      createComment: () => ({}),
    },
    Element: TouchTarget,
    SVGElement: class {},
  });
  const { mount } = await import("@vue/test-utils");
  const { useSwipeNavigation } = await import("./useSwipeNavigation");
  const onSwipe = jest.fn();
  const wrapper = mount({
    setup() {
      useSwipeNavigation({ axis: "x", onSwipe });
      return () => null;
    },
  });
  const page = new TouchTarget();
  const dialog = new TouchTarget(page, "dialog[open]");
  function touch(type: string, target: TouchTarget, clientX: number) {
    const event = Object.assign(new Event(type), {
      changedTouches: [{ clientX, clientY: 10 }],
    });
    window.dispatchEvent(
      Object.defineProperty(event, "target", { value: target }),
    );
  }
  try {
    const child = new TouchTarget(dialog);
    touch("touchstart", child, 180);
    touch("touchend", child, 20);
    expect(onSwipe).not.toHaveBeenCalled();
    touch("touchstart", page, 180);
    touch("touchend", page, 20);
    expect(onSwipe.mock.calls).toEqual([["left"]]);
  } finally {
    wrapper.unmount();
  }
});
