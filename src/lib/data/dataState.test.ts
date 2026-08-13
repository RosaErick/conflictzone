import { describe, it, expect } from "vitest";
import {
  resolveDataState,
  isStaleError,
  isHardError,
  isNonRetriableError,
  shouldRetryQuery,
} from "./dataState";
import { ApiClientError } from "$lib/api/client";

describe("resolveDataState", () => {
  it("prioritizes loading", () => {
    expect(resolveDataState({ isLoading: true, hasData: false })).toBe("loading");
  });

  it("classifies a 503 as stale", () => {
    const err = new ApiClientError("data is stale", 503);
    expect(resolveDataState({ isLoading: false, error: err, hasData: false })).toBe("stale");
  });

  it("classifies a non-503 error as error", () => {
    const err = new ApiClientError("boom", 500);
    expect(resolveDataState({ isLoading: false, error: err, hasData: false })).toBe("error");
  });

  it("returns empty when the successful response has no data", () => {
    expect(resolveDataState({ isLoading: false, hasData: false })).toBe("empty");
  });

  it("returns ready when there is data", () => {
    expect(resolveDataState({ isLoading: false, hasData: true })).toBe("ready");
  });
});

describe("isStaleError / isHardError", () => {
  it("treats only a 503 ApiClientError as stale", () => {
    expect(isStaleError(new ApiClientError("x", 503))).toBe(true);
    expect(isStaleError(new ApiClientError("x", 500))).toBe(false);
    expect(isStaleError(new Error("plain"))).toBe(false);
    expect(isStaleError(undefined)).toBe(false);
  });

  it("treats any non-stale error as hard", () => {
    expect(isHardError(new ApiClientError("x", 500))).toBe(true);
    expect(isHardError(new ApiClientError("x", 503))).toBe(false);
    expect(isHardError(undefined)).toBe(false);
  });
});

describe("isNonRetriableError / shouldRetryQuery", () => {
  it("marks 4xx and 503 as non-retriable", () => {
    expect(isNonRetriableError(new ApiClientError("x", 400))).toBe(true);
    expect(isNonRetriableError(new ApiClientError("x", 404))).toBe(true);
    expect(isNonRetriableError(new ApiClientError("x", 503))).toBe(true);
  });

  it("marks network (status 0) and generic 5xx as retriable", () => {
    expect(isNonRetriableError(new ApiClientError("net", 0))).toBe(false);
    expect(isNonRetriableError(new ApiClientError("boom", 500))).toBe(false);
  });

  it("treats 408 as non-retriable (it falls under the 4xx rule)", () => {
    // Note: the retry doc lists 408 as "retried once", but the implementation
    // classifies it with the 4xx branch — this test pins the actual behavior.
    expect(isNonRetriableError(new ApiClientError("timeout", 408))).toBe(true);
  });

  it("retries transient errors exactly once", () => {
    const transient = new ApiClientError("boom", 500);
    expect(shouldRetryQuery(0, transient)).toBe(true);
    expect(shouldRetryQuery(1, transient)).toBe(false);
  });

  it("never retries deterministic errors", () => {
    expect(shouldRetryQuery(0, new ApiClientError("bad", 400))).toBe(false);
    expect(shouldRetryQuery(0, new ApiClientError("stale", 503))).toBe(false);
  });
});
