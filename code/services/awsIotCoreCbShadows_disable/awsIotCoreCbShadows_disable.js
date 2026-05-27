/**
 * Type: Micro Service
 * Description: Disable hook fired by admin's `disable` endpoint when the registry's `components` row flips enabled=false.
 * Runs as: edgeiotcoresystemcreator@clearblade.com (dev-level auth)
 * Optional: admin treats a missing hook service as a no-op.
 *
 * @param {CbServer.BasicReq} req
 * @param {{ component_id: string; settings: Record<string, unknown> }} req.params
 * @param {CbServer.Resp} resp
 */

function awsIotCoreCbShadows_disable(req, resp) {
  const { component_id, settings } = req.params;
  console.log('disable', component_id, settings);
  // Disable behavior here. Pause whatever the component does without removing its resources.
  resp.success('');
}
