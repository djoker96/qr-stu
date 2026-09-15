#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export function releaseGateError({ sha, workflowRef, ancestor, runs }) {
  if (!/^[0-9a-f]{40}$/.test(sha)) return "ref must be a full lowercase 40-character commit SHA";
  if (workflowRef !== "refs/heads/main") return "release workflow must be dispatched from main";
  if (!ancestor) return "release SHA must be reachable from main";
  const match = runs.some((run) =>
    run.head_sha === sha &&
    run.head_branch === "main" &&
    run.event === "push" &&
    run.status === "completed" &&
    run.conclusion === "success"
  );
  return match ? null : "release SHA has no successful completed CI push run on main";
}

async function main() {
  const sha = process.env.RELEASE_SHA ?? "";
  const workflowRef = process.env.GITHUB_REF ?? "";
  const repository = process.env.GITHUB_REPOSITORY ?? "";
  const apiUrl = process.env.GITHUB_API_URL ?? "https://api.github.com";
  const token = process.env.GITHUB_TOKEN ?? "";

  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("ref must be a full lowercase 40-character commit SHA");
  if (!repository || !token) throw new Error("GitHub repository and token are required");

  let ancestor = true;
  try {
    execFileSync("git", ["merge-base", "--is-ancestor", sha, "origin/main"], { stdio: "ignore" });
  } catch {
    ancestor = false;
  }

  const url = new URL(`${apiUrl}/repos/${repository}/actions/workflows/ci.yml/runs`);
  url.search = new URLSearchParams({ branch: "main", event: "push", status: "completed", head_sha: sha, per_page: "100" });
  const response = await fetch(url, {
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "x-github-api-version": "2022-11-28",
    },
  });
  if (!response.ok) throw new Error(`GitHub Actions API returned ${response.status}`);
  const body = await response.json();
  const error = releaseGateError({ sha, workflowRef, ancestor, runs: body.workflow_runs ?? [] });
  if (error) throw new Error(error);
  console.log(`CI gate passed for ${sha}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
