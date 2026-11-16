import { DirectionProvider } from "@base-ui/react/direction-provider";
import { useState } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import "~/index.css";

import { act, render } from "../../../test/render";
import { getWorkspaceFocusRequestVersion, startWorkspaceFocus } from "../../lib/workspaceFocus";
import { PanelLayoutControls, WorkspaceTitlebarControls } from "./PanelLayoutControls";

function Workspace() {
  const [open, setOpen] = useState(true);
  return (
    <div>
      <div data-workspace-area="composer">
        <input aria-label="Message main thread" />
      </div>
      <PanelLayoutControls
        showThreadPanelControl={false}
        showTerminalControl={false}
        terminalAvailable={false}
        terminalOpen={false}
        terminalShortcutLabel={null}
        threadPanelOpen={false}
        threadPanelPresentation="inline"
        threadPanelShortcutLabel={null}
        rightPanelAvailable
        rightPanelOpen={open}
        rightPanelShortcutLabel={null}
        onToggleTerminal={() => {}}
        onToggleThreadPanel={() => {}}
        onToggleRightPanel={() => setOpen((value) => !value)}
      />
      {open ? (
        <div data-workspace-area="panel">
          <input aria-label="Message side chat" />
        </div>
      ) : null}
    </div>
  );
}

describe("PanelLayoutControls right panel toggle", () => {
  it("focuses the chat composer when a click closes the panel from inside it", async () => {
    using _focus = {
      [Symbol.dispose]: startWorkspaceFocus({ subscribe: () => () => {} } as never),
    };
    await using screen = await render(<Workspace />);
    await userEvent.click(screen.getByRole("textbox", { name: "Message side chat" }));

    await userEvent.click(screen.getByRole("button", { name: "Toggle right panel" }));

    await expect
      .element(screen.getByRole("textbox", { name: "Message main thread" }))
      .toHaveFocus();
  });

  it("keeps focus on the toggle when a keyboard close follows a press released off it", async () => {
    using _focus = {
      [Symbol.dispose]: startWorkspaceFocus({ subscribe: () => () => {} } as never),
    };
    await using screen = await render(<Workspace />);
    const toggle = screen.getByRole("button", { name: "Toggle right panel" });
    await userEvent.click(screen.getByRole("textbox", { name: "Message side chat" }));
    await act(() =>
      toggle.element().dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })),
    );
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.element(toggle).toHaveFocus();

    const focusRequests = getWorkspaceFocusRequestVersion();

    await userEvent.keyboard("{Enter}");

    await expect
      .element(screen.getByRole("textbox", { name: "Message side chat" }))
      .not.toBeInTheDocument();
    expect(getWorkspaceFocusRequestVersion()).toBe(focusRequests);
    await expect.element(toggle).toHaveFocus();
  });
});

it.each(["ltr", "rtl"] as const)(
  "positions panel controls away from the sidebar in %s and after changing direction",
  async (initialDirection) => {
    await page.viewport(1000, 800);
    const layout = (direction: "ltr" | "rtl") => (
      <DirectionProvider direction={direction}>
        <div dir={direction}>
          <WorkspaceTitlebarControls
            showMaximizeControl
            rightPanelOpen
            animationsActive={false}
            maximized={false}
            onToggleMaximized={() => {}}
          >
            <button type="button">Panels</button>
          </WorkspaceTitlebarControls>
        </div>
      </DirectionProvider>
    );
    await using screen = await render(layout(initialDirection));
    for (const direction of [
      initialDirection,
      initialDirection === "rtl" ? "ltr" : "rtl",
    ] as const) {
      await screen.rerender(layout(direction));
      await expect.element(screen.getByRole("button", { name: "Panels" })).toBeVisible();
      await vi.waitFor(() => {
        const controls = screen.container.querySelector<HTMLElement>(
          "[data-workspace-titlebar-controls]",
        )!;
        const bounds = controls.getBoundingClientRect();
        const edgeDistance = direction === "rtl" ? bounds.left : window.innerWidth - bounds.right;
        expect(edgeDistance).toBeGreaterThanOrEqual(10);
        expect(edgeDistance).toBeLessThan(20);
      });
    }
  },
);
