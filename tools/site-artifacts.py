"""Find the latest complete desktop measurements and Mac build from trusted main CI."""
import json
import os
import subprocess
import sys

REQUIRED = {
    "native-macos-arm64",
    "measurements-macos-arm64",
    "measurements-linux-x86_64",
    "measurements-windows-x86_64",
}


def api(path):
    repo = os.environ["GITHUB_REPOSITORY"]
    return json.loads(subprocess.check_output(["gh", "api", f"repos/{repo}/actions/{path}"]))


def latest():
    # Search by artifact, not run: many regular pushes can land between nights.
    # Existing three-platform main pushes seed the first deployment after rollout.
    page = 1
    seen = set()
    while True:
        result = api(f"artifacts?name=native-macos-arm64&per_page=100&page={page}")
        for artifact in result["artifacts"]:
            source = artifact["workflow_run"]
            run_id = source["id"]
            if (artifact["expired"] or source["head_branch"] != "main"
                    or source["head_repository_id"] != source["repository_id"] or run_id in seen):
                continue
            seen.add(run_id)
            run = api(f"runs/{run_id}")
            if (run["path"] != ".github/workflows/ci.yml" or run["conclusion"] != "success"
                    or run["event"] not in ("schedule", "workflow_dispatch", "push")):
                continue
            files = api(f"runs/{run_id}/artifacts?per_page=100")["artifacts"]
            if REQUIRED <= {item["name"] for item in files if not item["expired"]}:
                print(f"Using macOS and benchmark artifacts from {run_id} ({source['head_sha']})",
                      file=sys.stderr)
                return run_id
        if page * 100 >= result["total_count"]:
            raise SystemExit("No complete artifacts. Dispatch CI and releases on main with benchmarks enabled.")
        page += 1


if __name__ == "__main__":
    print(latest())
