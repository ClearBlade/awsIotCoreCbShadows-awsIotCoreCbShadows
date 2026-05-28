# Migrating awsIotCoreCbShadows to the new iotcore standards

This branch (`sasa-refactored`) shows the new layout. Diff against `main` for
the exact shape of the changes.

## What's new (must do)

1. **Add `manifest.json` at the repo root.** Tells the iotcore importer
   which directories in the repo to copy and where they should land inside
   the registry's template system.
   - Shape:
     ```json
     {
       "manifest_version": "1.0",
       "imports": [
         { "source": "code", "destination": "code" }
       ],
       "shared_imports": []
     }
     ```
   - Each entry: `{ source, destination }`. `source` = a path inside **this
     repo** (free-form). `destination` = where it lands in the **template
     system** and **must** use a recognized system-layout folder name (see
     the "Understanding the manifest" section at the bottom of this file).
   - `imports` is required (can be empty). `shared_imports` is for dirs
     shared with sibling components in a monorepo; can be omitted for
     single-component repos.
   - No leading `/`, no `..` segments.
   - The master catalog stores the path to this file on
     **`Components_Versions_Iot.manifest_path`** — per release, not per
     component, so the manifest can move between releases.

2. **Lifecycle service names stay `<component_id>_<action>`.** This repo
   already uses `awsIotCoreCbShadows_<action>` — no rename needed. The
   important point: there's no separate `prefix` concept anymore. The
   component's id is the only thing in the service name.

3. **Updated hook body shape.**
   - Old: `{ entity_id, component_id, mfe_settings }`
   - New: `{ component_id, settings }`
   - `entity_id` is gone. `mfe_settings` is renamed to `settings`. All
     hook bodies in this branch are updated.

4. **Update the master catalog rows.** Each `Components_Versions_Iot` row
   (one per release) for `awsIotCoreCbShadows` needs a `manifest_path` value
   (e.g. `"manifest.json"`). manifest_path lives on the version row, not on
   `Components_Iot`.

## What's gone (deleted from this branch)

1. **`awsIotCoreCbShadows_setup` service** — admin no longer fires it.
   Anything system-level it would have done should go into
   `awsIotCoreCbShadows_install`.

2. **`awsIotCoreCbShadows_teardown` service** — same. Fold its logic into
   `awsIotCoreCbShadows_uninstall`.

3. **`prefix` field on per-registry `components` rows** — admin doesn't
   read or write it.

4. **`system_component_id` field on per-registry `components` rows** —
   gone. Each catalog component is a singleton per registry, so the row's
   `id` already identifies the component.

5. **`entity_id` on hook bodies** — gone with the kind layer.

## What's no longer enforced

1. **Repo-root layout convention (`code/` / `data/` / etc).** The manifest
   decides everything. Put files wherever and map them where they need to
   land. This repo keeps the standard layout because it's the simple case.

2. **`_setup` / `_teardown` required.** Both gone.

3. **All five remaining hooks required.** Optional now — admin treats a
   missing hook service as a no-op. Ship only the hooks the component
   actually uses. This branch keeps all five since they're already here
   and useful as templates.

4. **Slug-pattern validation on user-chosen ids.** Each catalog component
   is a singleton per registry. The row id is the catalog id; admin only
   re-validates against master enablement.

## MFE note

If/when shadows wants to surface a nav-menu page, set the master
`Components_Mfes_Iot` row's `ui_injection_id` to the reserved value
`'page'`. That's the only signal the iotcore UI uses to render a nav
entry now. Currently shadows is backend-only, so no MFE row → no UI
surface → renders as a "no config" install on the registry's Components
tab.

## Quick checklist applied on this branch

- [x] Added `manifest.json` at repo root.
- [x] Removed `awsIotCoreCbShadows_setup` + `awsIotCoreCbShadows_teardown` dirs.
- [x] Updated all five remaining hook bodies to read
      `req.params.component_id` + `req.params.settings`. Dropped all reads
      of `mfe_settings` and `entity_id`.

Still to do outside this branch:

- [ ] Set `manifest_path` to `manifest.json` on each `Components_Versions_Iot`
      row for `awsIotCoreCbShadows`.
- [ ] Tag a new release so the catalog endpoint picks it up.

## Understanding the manifest

**What it is.** Think of the manifest as a *packing list with relabeling
instructions*. A ClearBlade system has a fixed folder layout (`code/`,
`data/`, `roles/`, …) and the platform importer only knows how to read that
layout. Your component's files can live anywhere in your repo. The manifest
is the translation layer: for each folder, it says "take what's at this path
in my repo, and treat it as if it lived at this path in the system."

**`source` is free.** Any path inside the repo. No required layout on the
source side.

**`destination` is constrained.** It must be a folder the platform importer
recognizes, or the files silently won't import. Recognized destinations:

| Destination | What lands there |
|-------------|------------------|
| `code/services` | microservices |
| `code/libraries` | shared code libraries |
| `data` | collections (each is a subfolder with a `schema.json`) |
| `roles` | custom roles |
| `users` | users |
| `devices` | devices |
| `edges` | edges |
| `portals` | portals |
| `adapters` | adapters |
| `bucket-sets` | bucket sets |
| `deployments` | deployments |
| `shared-caches` | shared caches |
| `message-type-triggers` | message-type triggers |
| `message-history-storage` | message history storage config |

You only declare the categories the component actually ships. No requirement
to include `code` + `data` + `roles` together.

**Path rules + the two ways to get it wrong:**

- Both `source` and `destination` must match
  `^[a-zA-Z0-9_.-]+(\/[a-zA-Z0-9_.-]+)*$` — no leading `/`, no `..`
  segments. Enforced by admin and again by the cb_console importer.
- **Missing source = hard failure.** If a `source` path doesn't exist in the
  repo at that release's tag, the import errors (`source path not found`) and
  the whole LOAD fails. Only list folders that actually exist. (This repo's
  `manifest.json` lists every folder because it's a cb-cli export and they
  all physically exist; trim it if you remove any.)
- **Unrecognized destination = silent no-op.** Map files to a destination not
  in the table (e.g. `mystuff/foo`) and the copy succeeds but the importer
  never looks there — nothing gets created, no error.

**`imports` vs `shared_imports`:** `imports` are folders this component owns.
`shared_imports` are folders shared with sibling components in the same
monorepo; admin ref-counts them so a shared folder only comes down on UNLOAD
when no remaining sibling still declares it. This repo is single-component,
so `shared_imports` is empty.
