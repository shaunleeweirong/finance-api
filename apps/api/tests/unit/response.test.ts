import { describe, it, expect } from "vitest";
import { success, error } from "../../src/utils/response.js";

describe("response envelope", () => {
  it("wraps data in standard envelope", () => {
    const result = success([{ id: 1 }], { total: 1, limit: 10, offset: 0 });
    expect(result).toEqual({
      data: [{ id: 1 }],
      meta: { total: 1, limit: 10, offset: 0 },
    });
  });

  it("wraps error in standard envelope", () => {
    const result = error("Not found", 404);
    expect(result).toEqual({
      error: { message: "Not found", status: 404 },
    });
  });
});
