import { startTimeline } from "@jspsych/test-utils";

import resize from ".";

jest.useFakeTimers();

async function startResize() {
  const { displayElement } = await startTimeline([{ type: resize, item_width: 2, item_height: 1 }]);
  const handle = displayElement.querySelector<HTMLElement>("#jspsych-resize-handle");
  const box = displayElement.querySelector<HTMLElement>("#jspsych-resize-div");
  // jsdom has neither PointerEvent nor native pointer capture.
  handle.setPointerCapture = jest.fn();
  function pointer(type: string, x: number, y: number, id = 1) {
    const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
    Object.assign(event, { pointerId: id, pointerType: "touch", isPrimary: id === 1 });
    handle.dispatchEvent(event);
  }
  return { handle, box, pointer };
}

describe("resize", () => {
  it("resizes from a touch drag and ignores a second finger", async () => {
    const { box, handle, pointer } = await startResize();
    pointer("pointerdown", 50, 25);
    pointer("pointermove", 70, 25);
    expect(box.style.width).toBe("140px");
    expect(box.style.height).toBe("70px");
    expect(handle.setPointerCapture).toHaveBeenCalledWith(1);
    pointer("pointerdown", 90, 20, 2);
    pointer("pointermove", 90, 80, 2);
    expect(box.style.width).toBe("140px");
  });

  it.each(["pointerup", "pointercancel", "lostpointercapture"])(
    "stops resizing on %s and accepts a fresh drag",
    async (end) => {
      const { box, pointer } = await startResize();
      pointer("pointerdown", 50, 25);
      pointer(end, 50, 25);
      pointer("pointermove", 80, 25);
      expect(box.style.width).toBe("100px");
      pointer("pointerdown", 50, 25);
      pointer("pointermove", 50, 0);
      expect(box.style.height).toBe("20px");
      expect(box.style.width).toBe("40px");
    }
  );
});
