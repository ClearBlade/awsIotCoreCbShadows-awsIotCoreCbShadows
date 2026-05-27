/**
 * Type: Micro Service
 * Description: Enable hook fired by admin's `enable` endpoint when the registry's `components` row flips enabled=true.
 * Runs as: edgeiotcoresystemcreator@clearblade.com (dev-level auth)
 * Optional: admin treats a missing hook service as a no-op.
 *
 * @param {CbServer.BasicReq} req
 * @param {{ component_id: string; settings: Record<string, unknown> }} req.params
 * @param {CbServer.Resp} resp
 */

function awsIotCoreCbShadows_enable(req, resp) {
  const { component_id, settings } = req.params;
  console.log('enable', component_id, settings);
  // Enable behavior here. Resume whatever disable paused.
  resp.success('');
}
