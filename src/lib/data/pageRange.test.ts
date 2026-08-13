import { describe, it, expect } from "vitest";
import { pageRange } from "./pageRange";

describe("pageRange", () => {
  it("returns [] / [1] for trivial totals", () => {
    expect(pageRange(1, 0)).toEqual([]);
    expect(pageRange(1, 1)).toEqual([1]);
  });

  it("lists every page when they all fit (no ellipsis)", () => {
    expect(pageRange(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("adds an ellipsis on the right near the start", () => {
    expect(pageRange(1, 10)).toEqual([1, 2, "ellipsis", 10]);
  });

  it("adds ellipses on both sides in the middle", () => {
    expect(pageRange(5, 10)).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
  });

  it("collapses a single-page gap into the page itself", () => {
    expect(pageRange(2, 10)).toEqual([1, 2, 3, "ellipsis", 10]);
  });
});
