/**
 * Type: Micro Service
 * Description: Uninstall hook fired by admin's UNLOAD before template's removeIPM deletes the imported files. Use it to release whatever the install hook allocated. Replaces both the old `_uninstall` (per-instance) and `_teardown` (system-level) hooks since each catalog component is a singleton per registry.
 * Runs as: edgeiotcoresystemcreator@clearblade.com (dev-level auth)
 * Optional: admin treats a missing hook service as a no-op.
 *
 * @param {CbServer.BasicReq} req
 * @param {{ component_id: string; settings: Record<string, unknown> }} req.params
 * @param {CbServer.Resp} resp
 */

function awsIotCoreCbShadows_uninstall(req, resp) {
  const { component_id, settings } = req.params;
  console.log('uninstall', component_id, settings);
  // Uninstall behavior here. Undo whatever install set up.
  resp.success('');
}
