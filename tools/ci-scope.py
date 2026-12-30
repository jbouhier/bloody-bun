"""Choose CI work from the complete PR merge diff or main push range."""
import os
import subprocess


def scope(paths):
    result = "skip"
    for path in paths:
        if path.startswith(("research/", ".github/ISSUE_TEMPLATE/")) or path == ".github/PULL_REQUEST_TEMPLATE.md":
            continue
        # Native installer tests and bench --check consume these site files.
        if (path.startswith("site/public/install") or path == "site/src/benchmark-data.json"
                or (path.startswith("site/public/") and path.endswith(".json"))):
            return "full"
        if (path.startswith(("site/", "docs/", "skills/", "RELEASE-"))
                or path in {"README.md", "bbun/README.md", "CONTRIBUTING.md", "SECURITY.md",
                            "tools/assemble-benchmarks.py"}):
            result = "site"
        else:
            return "full"
    return result


def main():
    event = os.environ["GITHUB_EVENT_NAME"]
    if event == "pull_request":
        base = "HEAD^1"  # First parent of GitHub's test merge is the PR base.
    elif event == "push" and os.environ["GITHUB_REF"] == "refs/heads/main":
        base = os.environ["BEFORE"]
    else:
        return "full"
    # Include both sides of moves. Missing history after a force push needs full CI.
    diff = subprocess.run(["git", "diff", "--name-only", "--no-renames", "-z", base, "HEAD"],
                          stdout=subprocess.PIPE)
    if diff.returncode:
        return "full"
    return scope(os.fsdecode(diff.stdout).split("\0")[:-1])


if __name__ == "__main__":
    print(main())
