# Migrating awsIotCoreCbShadows to the new iotcore standards

This branch (`sasa-refactor`) shows the current layout. Diff against `main`
for the exact shape of the changes.

## What's new (must do)

1. **Add `component.json` at the repo root.** Single source of truth the
   iotcore importer reads to decide what files to ship and what runtime
   wiring the component needs.
   - Shape:
     ```json
     {
       "manifestVersion": "1.0",
       "id": "awsIotCoreCbShadows",
       "name": "AWS IoT Core Shadow Sync",
       "type": "external",
       "owner": "ClearBlade",
       "description": "...",
       "componentVersion": "1.0.0",
       "imports": [
         "code/services/awsIotCoreCbShadows*/**",
         "code/libraries/aws_shadow_lib/**",
         "data/awsIotCoreCbShadows.json",
         "roles/**"
       ],
       "secrets": [
         { "key": "aws_access_key_id", "label": "AWS Access Key ID", "required": true }
       ]
     }
     ```
   - **`imports` is a list of glob strings**, gitignore-style (supports `**`,
     `*`, `?`, `{a,b}` alternation, `!` negation, last-match-wins). Each
     glob's *fixed prefix* (the path before any wildcard) must exist
     somewhere in the repo or cb_console fails the LOAD.
   - No `shared_imports`. No `{source, destination}` pairs. Paths now match
     system-layout folders directly (`code/services/...`, `data/...`, etc).
   - The master catalog stores the path to this file on
     **`Components_Versions_Iot.manifest_path`** — per release, not per
     component.

2. **Component id is the only prefix.** Every installable file name must
   begin with the component id so two components on the same registry can't
   clash. This repo already follows it (`awsIotCoreCbShadows`,
   `awsIotCoreCbShadows_install`, `aws_shadow_lib` excepted as a private
   helper library).

3. **Hook body shape: `{ component_id, settings }`.** All five hooks read
   these. `entity_id` and `mfe_settings` are gone.

4. **Runtime secrets via the `secrets` block.** Declare every external
   credential the component needs (AWS keys, API tokens, etc). At install
   time the operator picks an already-uploaded secret from their project for
   each declared slot; admin pushes the value to the registry as a system
   Secret named `component_<id>_<slot>` before firing the install hook.
   Required-but-unmapped slots block the install.
   - This component declares `aws_access_key_id`, `aws_secret_access_key`,
     `aws_region`, all required.
   - `awsIotCoreCbShadows_install` reads those Secrets and fails the install
     if any are missing — a guard for misconfigured registries.

5. **Update master catalog rows.** Each `Components_Versions_Iot` row needs
   `manifest_path` = `"component.json"`.

## What's gone

- `manifest.json` (renamed → `component.json`, new shape)
- `manifest_version` (now `manifestVersion`)
- `shared_imports` field
- `{ source, destination }` import pairs (now glob strings)
- `awsIotCoreCbShadows_setup` / `_teardown` services (folded into install /
  uninstall)
- `prefix`, `system_component_id`, `entity_id` on per-registry rows
- Hard `code/`/`data/` layout requirement

## What's still optional

- All five lifecycle hooks. Admin treats a missing hook service as a no-op.
  This repo keeps the full set as templates.

## MFE note

If shadows ever ships a nav-menu page, add an entry to the manifest's
`mfes` array with `ui_injection_id: "page"`. That's the reserved slot the
iotcore UI renders in the DetailMenu. Currently shadows is backend-only.

## Quick checklist applied on this branch

- [x] Renamed `manifest.json` → `component.json`, new shape.
- [x] Added `id`, `name`, `type`, `componentVersion`, glob `imports`,
      `secrets` declaration.
- [x] Updated `awsIotCoreCbShadows_install` to read pushed secrets via
      `component_<id>_<slot>` and fail when missing.

Still to do outside this branch:

- [ ] Set `manifest_path = "component.json"` on each
      `Components_Versions_Iot` row for `awsIotCoreCbShadows`.
- [ ] Tag a release so iotcore's catalog endpoint picks it up.

## Understanding `imports` globs

The importer walks each glob in order against the repo tree. Matched files
are copied into a clean system-layout folder, then handed to cb_console.

- Paths land where they match — `code/services/foo/foo.js` in the repo
  becomes `code/services/foo/foo.js` in the registry's template system.
- The **fixed prefix** of every include glob must exist in the repo. For
  `code/services/awsIotCoreCbShadows*/**` the prefix is `code/services/`;
  if that folder is missing, the LOAD aborts with a clear error rather than
  silently shipping nothing.
- Recognized destinations the platform actually wires up: `code/services`,
  `code/libraries`, `data`, `roles`, `users`, `devices`, `edges`,
  `portals`, `adapters`, `bucket-sets`, `deployments`, `shared-caches`,
  `message-type-triggers`, `message-history-storage`. Files matched into an
  unrecognized destination are copied but never imported.

## Understanding `secrets`

Declared in `component.json`; **values never live in the repo**. Flow:

1. Operator uploads secret values once per project on the IoTCoreAdmin
   "Uploaded Secrets" screen. Each upload becomes an admin Secret + a row
   in `uploaded_secrets`.
2. When installing this component on a registry, the Add dialog renders a
   dropdown for each declared slot. Required slots must be mapped before
   the Add button enables.
3. Admin reads the mapped admin Secret, calls the registry's
   `setComponentSecret` template service, which stores it on the
   registry's system as `component_<id>_<slot>`. A row is written to
   `component_secret_mappings` for rotation.
4. The install hook runs. It can read those Secrets directly.
5. On UNLOAD, admin calls `deleteComponentSecret` per slot and clears the
   mapping rows.

Rotation: re-upload, repoint mappings, admin re-pushes to every registry
that uses that uploaded secret.
