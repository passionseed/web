import { render, screen } from "@testing-library/react";

import { PostCard } from "./PostCard";

const post = (author: object): any => ({
  id: "post-1",
  author_id: "user-abc123",
  content: "Hello",
  created_at: "2027-01-01T00:00:00Z",
  like_count: 0,
  comment_count: 0,
  is_liked: false,
  author: { id: "user-abc123", full_name: null, username: null, avatar_url: null, ...author },
});

it("names an author without a username neutrally, with no @ line", () => {
  render(<PostCard post={post({})} />);
  expect(screen.getByText("สมาชิก abc123")).toBeTruthy();
  expect(screen.queryByText(/@|null/)).toBeNull();
});

it("still shows the full name and a picked username", () => {
  render(<PostCard post={post({ full_name: "Example Name", username: "rocketfox" })} />);
  expect(screen.getByText("Example Name")).toBeTruthy();
  expect(screen.getByText("@rocketfox")).toBeTruthy();
});
