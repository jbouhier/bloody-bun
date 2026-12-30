"""Build a local bsqlite workspace member without modifying Blood's package cache."""
from pathlib import Path
import json
import subprocess

root = Path(__file__).resolve().parents[1]
manifest = root / "tools/bsqlite"
# A clean runner has no official repository mirror yet. Fetch the pinned
# dependency first, then verify it offline before copying any source.
lock = manifest / "package.lock"
pinned = lock.read_bytes()


def package_info():
    return json.loads(subprocess.check_output(
        ["blood", "--json", "pkg", "info", "bsqlite"], cwd=manifest
    ))


if not package_info()["cached"]:
    subprocess.run(["blood", "pkg", "fetch"], cwd=manifest, check=True)
    if lock.read_bytes() != pinned:
        raise SystemExit("Unexpected bsqlite lockfile change")
subprocess.run(["blood", "--frozen", "pkg", "fetch"], cwd=manifest, check=True)
source = Path(package_info()["cache_path"])
target = root / "sqlite/src/upstream"

# Only route writes through the row scheduler while a statement is observed.
# Leave SQLite's unfiltered DELETE optimization alone on trigger-free tables.
edits = {
    "storage/pager.blood": [
        ("pub struct Pager {", "pub struct Pager {\n    priv lookup: FieldCache = FieldCache {},"),
    ],
    "write/mutation/apply.blood": [
        ("    let pbuf = std.bytes.Bytes.new()\n    for tree in mu_indexes(rules, indexes) {\n        let spec = cat.trees[tree.raw]\n        let old_in",
         """    let prior = p.mutation
    let pbuf = std.bytes.Bytes.new()
    for tree in mu_indexes(rules, indexes) {
        let spec = cat.trees[tree.raw]
        let old_in"""),
        ("    if old is .Some(a) { mu_account(mut facts, table, a, false) }",
         """    field_write(mut p.lookup, pspec.root.raw, prior, p.mutation, old, next)
    if old is .Some(a) { mu_account(mut facts, table, a, false) }"""),
    ],
    # A released statement/savepoint and a verified commit preserve logical contents.
    **{path: [
        ("            mu_advance(mut s.facts, s.pager.schema_epoch, before, s.pager.mutation)",
         """            field_restamp(mut s.pager, s.pager.schema_epoch, before)
            mu_advance(mut s.facts, s.pager.schema_epoch, before, s.pager.mutation)"""),
    ] for path in ("session/schema_exec.blood", "session/writer.blood")},
    "session/control.blood": [
        ("    if committed_ok && same_cookie {",
         """    if committed_ok && same_cookie {
        field_restamp(mut s.pager, mark.epoch, before_mutation)"""),
    ],
    "schema/fk/debt.blood": [
        ("priv struct RuleState {", "priv struct RuleState {\n    priv observer: RowLog = RowLog {},"),
    ],
    "write/trigger/events.blood": [
        ("priv fn needs_events(cat: Catalog, state: RuleState, table: TableId) -> bool {",
         """priv fn needs_events(cat: Catalog, state: RuleState, table: TableId) -> bool {
    state.observer.enabled || has_rules(cat, state, table)
}

priv fn has_rules(cat: Catalog, state: RuleState, table: TableId) -> bool {"""),
        ("            restore_event(mut frame.event, move change)",
         """            if state.observer.enabled && !frame.event.internal {
                observe_row(mut state.observer, cat.schema.tables[table.raw], change)
            }
            restore_event(mut frame.event, move change)"""),
    ],
    "write/mutation.blood": [
        ("    if range.lo > range.hi { return }\n    let at = if range.lo == std.i64.MIN",
         """    if range.lo > range.hi { return }
    if verify is .None && primary.kind is .Rowids && t.generated.len() == 0 {
        return scan_mutation_keys(mut p, primary, t, q, defaults.view_of(), range, mut e, mut work)?
    }
    let at = if range.lo == std.i64.MIN"""),
    ],
    "write/mutation/exec.blood": [
        ("statement_policy(m.policy) || needs_events(cat, state, table)",
         """statement_policy(m.policy) || has_rules(cat, state, table) ||
        (state.observer.enabled && (m.targets.len() != 0 || m.query.filter is .Some || m.returning is .Some))"""),
    ],
}

files = {}
for path in source.rglob("*.blood"):
    if path.name.endswith(("_tests.blood", "_spec.blood")) or path.name in ("tests.blood", "package.blood", "fixtures.blood"):
        continue
    relative = path.relative_to(source)
    text = path.read_text(encoding="utf-8")
    for old, new in edits.pop(relative.as_posix(), []):
        if text.count(old) != 1:
            raise SystemExit(f"Review bsqlite observer patch for {relative}")
        text = text.replace(old, new)
    files[target / relative] = text.encode()
if edits:
    raise SystemExit(f"Missing bsqlite patch targets {list(edits)}")
for path, data in files.items():
    if not path.exists() or path.read_bytes() != data:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
for stale in target.rglob("*.blood"):
    if stale not in files:
        stale.unlink()
