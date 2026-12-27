import { fireEvent, render, screen } from "@testing-library/react";

import { DemoDayOpenSwitch } from "../DemoDayOpenSwitch";

const mockSet = jest.fn<Promise<undefined>, [boolean]>(async () => undefined);
jest.mock("@/app/admin/hackathon/demo-day/actions", () => ({ setStudentsOpenAction: (o: boolean) => mockSet(o) }));

describe("DemoDayOpenSwitch", () => {
  it("says the form is closed to students and offers to open it, after a confirm", () => {
    jest.spyOn(window, "confirm").mockReturnValue(true);
    render(<DemoDayOpenSwitch open={false} invitedTeams={1} />);
    expect(screen.getByText(/closed to students/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /open to invited students/i }));
    expect(mockSet).toHaveBeenCalledWith(true);
  });

  it("offers to close it when open", () => {
    render(<DemoDayOpenSwitch open invitedTeams={1} />);
    expect(screen.getByText(/open to students on 1 invited team/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(mockSet).toHaveBeenCalledWith(false);
  });
});
