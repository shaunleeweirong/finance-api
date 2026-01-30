import { describe, it, expect, vi } from "vitest";

// Mock redis to avoid env validation at import time
vi.mock("../../src/config/redis.js", () => ({
  redis: { incr: vi.fn(), expire: vi.fn() },
}));

import { getPlanLimits } from "../../src/middleware/rate-limit.js";

describe("rate limit middleware", () => {
  describe("getPlanLimits", () => {
    it("returns free tier limits", () => {
      expect(getPlanLimits("free")).toEqual({ perSecond: 5, dailyQuota: 500 });
    });

    it("returns starter tier limits", () => {
      expect(getPlanLimits("starter")).toEqual({
        perSecond: 30,
        dailyQuota: 5000,
      });
    });

    it("returns pro tier limits", () => {
      expect(getPlanLimits("pro")).toEqual({
        perSecond: 100,
        dailyQuota: 50000,
      });
    });

    it("returns enterprise tier limits", () => {
      expect(getPlanLimits("enterprise")).toEqual({
        perSecond: 500,
        dailyQuota: 1000000,
      });
    });

    it("defaults to free tier for unknown plan", () => {
      expect(getPlanLimits("unknown")).toEqual({
        perSecond: 5,
        dailyQuota: 500,
      });
    });
  });
});
