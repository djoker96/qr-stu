import test from "node:test";
import assert from "node:assert/strict";
import { releaseGateError } from "./verify-release-ci.mjs";

const sha = "a".repeat(40);
const success = { head_sha: sha, head_branch: "main", event: "push", status: "completed", conclusion: "success" };
const input = (override = {}) => ({ sha, workflowRef: "refs/heads/main", ancestor: true, runs: [success], ...override });

test("accepts only the exact successful CI push SHA", () => {
  assert.equal(releaseGateError(input()), null);
});

test("rejects malformed SHA", () => {
  assert.match(releaseGateError(input({ sha: "abc" })), /40-character/);
});

test("rejects SHA outside main", () => {
  assert.match(releaseGateError(input({ ancestor: false })), /reachable from main/);
});

test("rejects missing CI run", () => {
  assert.match(releaseGateError(input({ runs: [] })), /no successful/);
});

test("rejects running CI", () => {
  assert.match(releaseGateError(input({ runs: [{ ...success, status: "in_progress", conclusion: null }] })), /no successful/);
});

test("rejects failed CI", () => {
  assert.match(releaseGateError(input({ runs: [{ ...success, conclusion: "failure" }] })), /no successful/);
});
