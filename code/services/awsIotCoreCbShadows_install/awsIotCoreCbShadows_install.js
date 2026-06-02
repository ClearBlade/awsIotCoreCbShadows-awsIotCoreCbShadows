/**
 * Type: Micro Service
 * Description: Install hook fired by template's loadIPM after the component's code lands on the registry. Replaces both the old `_setup` (system-level) and old `_install` (per-instance) hooks since each catalog component is now a singleton per registry — one row, one install call.
 * Runs as: edgeiotcoresystemcreator@clearblade.com (dev-level auth)
 * Optional: admin treats a missing hook service as a no-op.
 *
 * @param {CbServer.BasicReq} req
 * @param {{ component_id: string; settings: Record<string, unknown> }} req.params
 * @param {CbServer.Resp} resp
 */

function awsIotCoreCbShadows_install(req, resp) {
  var component_id = req.params.component_id;
  var settings = req.params.settings;
  var secretName = function (slot) {
    return 'component_' + component_id + '_' + slot;
  };
  var cb = ClearBladeAsync;

  Promise.all([
    cb.Secret().read(secretName('aws_access_key_id')),
    cb.Secret().read(secretName('aws_secret_access_key')),
    cb.Secret().read(secretName('aws_region')),
  ])
    .then(function () {
      console.log('install', component_id, settings, '(aws creds present)');
      resp.success('');
    })
    .catch(function (err) {
      resp.error('install failed: declared secret missing on registry: ' + (err && err.message ? err.message : err));
    });
}
