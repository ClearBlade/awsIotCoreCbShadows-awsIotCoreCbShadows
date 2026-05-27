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
   - Each entry: `{ source, destination }`.
     - `source` = path inside **this repo**.
     - `destination` = path inside the **template system** the importer should write to.
   - `imports` is required (can be empty). `shared_imports` is for dirs
     shared with sibling components in a monorepo; can be omitted for
     single-component repos.
   - No leading `/`, no `..` segments.
   - The master catalog's `Components_Iot.manifest_path` column stores the
     path to this file inside the repo.

2. **Lifecycle service names stay `<component_id>_<action>`.** This repo
   already uses `awsIotCoreCbShadows_<action>` — no rename needed. The
   important point: there's no separate `prefix` concept anymore. The
   component's id is the only thing in the service name.

3. **Updated hook body shape.**
   - Old: `{ entity_id, component_id, mfe_settings }`
   - New: `{ component_id, settings }`
   - `entity_id` is gone. `mfe_settings` is renamed to `settings`. All
     hook bodies in this branch are updated.

4. **Update the master catalog row.** The `Components_Iot` row for
   `awsIotCoreCbShadows` needs a `manifest_path` value (e.g. `"manifest.json"`).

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

- [ ] Update the master `Components_Iot` row's `manifest_path` column to
      `manifest.json`.
- [ ] Tag a new release so the catalog endpoint picks it up.
