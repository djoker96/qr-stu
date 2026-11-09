import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const source = readFileSync(new URL("../../deploy/ci-release.sh", import.meta.url), "utf8");
const image = `ghcr.io/djoker96/qr-stu:sha-${"a".repeat(40)}`;

function run(command, { loginExit = 0, releaseExit = 0, terminate = false, input = "fixture-registry-token" } = {}) {
  const directory = mkdtempSync(join(tmpdir(), "qrstu-release-test-"));
  try {
    const release = join(directory, "release.sh");
    const script = join(directory, "ci-release.sh");
    writeFileSync(script, source.replace("/opt/qrstu/release.sh", release));
    writeFileSync(join(directory, "docker"), `#!/bin/sh
set -eu
[ "$*" = 'login ghcr.io --username djoker96 --password-stdin' ]
printf '%s' "$DOCKER_CONFIG" > "$TEST_ROOT/config-path"
[ "$(cat)" = 'fixture-registry-token' ]
printf '{}' > "$DOCKER_CONFIG/config.json"
exit "$MOCK_LOGIN_EXIT"
`, { mode: 0o700 });
    writeFileSync(release, `#!/bin/sh
set -eu
[ "$#" -eq 1 ] && [ "$1" = "$EXPECTED_IMAGE" ]
[ -f "$DOCKER_CONFIG/config.json" ]
touch "$TEST_ROOT/released"
if [ "$MOCK_TERMINATE" = 1 ]; then kill -TERM "$PPID"; fi
exit "$MOCK_RELEASE_EXIT"
`, { mode: 0o700 });
    const result = spawnSync("sh", [script], {
      input,
      encoding: "utf8",
      timeout: 5000,
      env: {
        ...process.env,
        PATH: `${directory}:${process.env.PATH}`,
        SSH_ORIGINAL_COMMAND: command,
        TEST_ROOT: directory,
        MOCK_LOGIN_EXIT: String(loginExit),
        MOCK_RELEASE_EXIT: String(releaseExit),
        MOCK_TERMINATE: terminate ? "1" : "0",
        EXPECTED_IMAGE: image,
      },
    });
    assert.ifError(result.error);
    assert.ok(!`${result.stdout}${result.stderr}`.includes("fixture-registry-token"));
    const configPath = join(directory, "config-path");
    const loginAttempted = existsSync(configPath);
    if (loginAttempted) assert.equal(existsSync(readFileSync(configPath, "utf8")), false, "temporary credentials removed");
    return { status: result.status, loginAttempted, released: existsSync(join(directory, "released")) };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("authenticates from stdin and releases the validated image with temporary credentials", () => {
  assert.deepEqual(run(`release ${image}`), { status: 0, loginAttempted: true, released: true });
});

test("rejects commands and untrusted image references before authentication", () => {
  for (const command of ["", `sh ${image}`, "release ghcr.io/djoker96/qr-stu:latest", `release ${image};id`, `release ${image} extra`]) {
    assert.deepEqual(run(command, { input: "" }), { status: 1, loginAttempted: false, released: false });
  }
});

test("cleans credentials and stops before release when login fails", () => {
  assert.deepEqual(run(`release ${image}`, { loginExit: 7 }), { status: 7, loginAttempted: true, released: false });
});

test("fails closed without a registry token", () => {
  assert.deepEqual(run(`release ${image}`, { input: "" }), { status: 1, loginAttempted: true, released: false });
});

test("cleans credentials and preserves the release failure status", () => {
  assert.deepEqual(run(`release ${image}`, { releaseExit: 8 }), { status: 8, loginAttempted: true, released: true });
});

test("cleans credentials when the SSH command is terminated", () => {
  assert.deepEqual(run(`release ${image}`, { terminate: true }), { status: 1, loginAttempted: true, released: true });
});
