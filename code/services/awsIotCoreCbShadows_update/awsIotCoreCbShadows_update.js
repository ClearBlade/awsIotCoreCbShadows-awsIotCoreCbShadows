/**
 * Type: Micro Service
 * Description: Update hook fired by admin's `update` endpoint when the registry's `components` row settings change.
 * Runs as: edgeiotcoresystemcreator@clearblade.com (dev-level auth)
 * Optional: admin treats a missing hook service as a no-op.
 *
 * @param {CbServer.BasicReq} req
 * @param {{ component_id: string; settings: Record<string, unknown> }} req.params
 * @param {CbServer.Resp} resp
 */

function awsIotCoreCbShadows_update(req, resp) {
  const { component_id, settings } = req.params;
  console.log('update', component_id, settings);
  // Update behavior here. Apply the new settings.
  resp.success('');
}
