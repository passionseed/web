import { fireEvent, render, screen } from "@testing-library/react";

import { IntentLink } from "../IntentLink";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ prefetch, children, ...rest }: { prefetch?: boolean | null; children: React.ReactNode }) => (
    <a {...rest} data-prefetch={String(prefetch)}>
      {children}
    </a>
  ),
}));

const link = () => screen.getByRole("link", { name: "About" });

it("loads nothing early until someone reaches for the link", () => {
  render(<IntentLink href="/about">About</IntentLink>);
  expect(link()).toHaveAttribute("data-prefetch", "false");
});

it.each([
  ["a mouse", () => fireEvent.mouseEnter(link())],
  ["a finger", () => fireEvent.touchStart(link())],
  ["the keyboard", () => fireEvent.focus(link())],
])("loads the page early on %s, and keeps the caller's own handlers", (_name, reach) => {
  const seen = jest.fn();
  render(
    <IntentLink href="/about" onMouseEnter={seen} onTouchStart={seen} onFocus={seen}>
      About
    </IntentLink>,
  );
  reach();
  expect(link()).toHaveAttribute("data-prefetch", "null");
  expect(seen).toHaveBeenCalledTimes(1);
});
