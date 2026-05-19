/**
 * Type: Stream Service
 * Description: A service that does not have an execution timeout which allows for infinite execution of logic.
 * @param {CbServer.BasicReq} req
 * @param {string} req.systemKey
 * @param {string} req.systemSecret
 * @param {string} req.userEmail
 * @param {string} req.userid
 * @param {string} req.userToken
 * @param {boolean} req.isLogging
 * @param {[id: string]} req.params
 * @param {CbServer.Resp} resp
 */

function awsIotCoreCbShadows(req, resp) {

  var client    = new MQTT.Client();
  var shadowLib = awsIotCoreCbShadows_lib();
  var mqttLib   = aws_mqtt_lib();

  var SHARED_GET_TOPIC          = "$share/shadowGet/"         + shadowLib.GET_CLASSIC_SHADOW_TOPIC;
  var SHARED_UPDATE_TOPIC       = "$share/shadowUpdate/"      + shadowLib.UPDATE_CLASSIC_SHADOW_TOPIC;
  var SHARED_DELETE_TOPIC       = "$share/shadowDelete/"      + shadowLib.DELETE_CLASSIC_SHADOW_TOPIC;
  var SHARED_NAMED_GET_TOPIC    = "$share/namedShadowGet/"    + shadowLib.GET_NAMED_SHADOW_TOPIC;
  var SHARED_NAMED_UPDATE_TOPIC = "$share/namedShadowUpdate/" + shadowLib.UPDATE_NAMED_SHADOW_TOPIC;
  var SHARED_NAMED_DELETE_TOPIC = "$share/namedShadowDelete/" + shadowLib.DELETE_NAMED_SHADOW_TOPIC;

  client.subscribe(SHARED_GET_TOPIC, handleGet)
    .catch(function (err) { resp.error("subscribe get failed: " + err.message); });

  client.subscribe(SHARED_UPDATE_TOPIC, handleUpdate)
    .catch(function (err) { resp.error("subscribe update failed: " + err.message); });

  client.subscribe(SHARED_DELETE_TOPIC, handleDelete)
    .catch(function (err) { resp.error("subscribe delete failed: " + err.message); });

  client.subscribe(SHARED_NAMED_GET_TOPIC, handleNamedGet)
    .catch(function (err) { resp.error("subscribe named get failed: " + err.message); });

  client.subscribe(SHARED_NAMED_UPDATE_TOPIC, handleNamedUpdate)
    .catch(function (err) { resp.error("subscribe named update failed: " + err.message); });

  client.subscribe(SHARED_NAMED_DELETE_TOPIC, handleNamedDelete)
    .catch(function (err) { resp.error("subscribe named delete failed: " + err.message); });

  // ── GET ───────────────────────────────────────────────────────────────────────

  function handleGet(topic, msg) {
    console.log("GET on topic " + topic);
    var thingName     = mqttLib.getThingNameFromTopic(topic);
    var clientToken   = tryParseClientToken(msg.payload);
    var acceptedTopic = mqttLib.addThingNameToTopic(shadowLib.GET_CLASSIC_SHADOW_ACCEPTED_TOPIC, thingName);
    var rejectedTopic = mqttLib.addThingNameToTopic(shadowLib.GET_CLASSIC_SHADOW_REJECTED_TOPIC, thingName);

    shadowLib.retrieveShadow("", thingName)
      .then(function (result) {
        if (result.DATA.length > 0) {
          var payload = shadowLib.createShadowFromRow(result.DATA[0]);
          payload.clientToken = clientToken;
          publish(acceptedTopic, payload);
        } else {
          publish(rejectedTopic, { code: 404, message: "No shadow for " + thingName, clientToken: clientToken });
        }
      })
      .catch(function (err) {
        publish(rejectedTopic, { code: 500, message: err.message || JSON.stringify(err), clientToken: clientToken });
      });
  }

  // ── UPDATE ────────────────────────────────────────────────────────────────────

  function handleUpdate(topic, msg) {
    console.log("UPDATE on topic " + topic);
    var thingName    = mqttLib.getThingNameFromTopic(topic);
    var clientToken  = tryParseClientToken(msg.payload);
    var thingState   = JSON.parse(msg.payload);
    var now          = new Date().toISOString();

    var acceptedTopic  = mqttLib.addThingNameToTopic(shadowLib.UPDATE_CLASSIC_SHADOW_ACCEPTED_TOPIC,  thingName);
    var rejectedTopic  = mqttLib.addThingNameToTopic(shadowLib.UPDATE_CLASSIC_SHADOW_REJECTED_TOPIC,  thingName);
    var deltaTopic     = mqttLib.addThingNameToTopic(shadowLib.UPDATE_CLASSIC_SHADOW_DELTA_TOPIC,     thingName);
    var documentsTopic = mqttLib.addThingNameToTopic(shadowLib.UPDATE_CLASSIC_SHADOW_DOCUMENTS_TOPIC, thingName);

    shadowLib.retrieveShadow("", thingName)
      .then(function (result) {
        var storedShadow = result.DATA.length > 0
          ? result.DATA[0]
          : { thing_name: thingName, name: "", last_updated: now, version: 0,
              reported_state: {}, reported_metadata: {}, desired_state: {}, desired_metadata: {} };

        var dbUpdates = { thing_name: thingName, name: "", last_updated: now };
        shadowLib.cloneDbShadow(storedShadow, dbUpdates);

        if (thingState.state && thingState.state.reported)
          shadowLib.processUpdatesFromDevice(thingState, dbUpdates);
        if (thingState.state && thingState.state.desired)
          shadowLib.processUpdatesFromClient(thingState, dbUpdates);

        return shadowLib.upsertShadow(dbUpdates)
          .then(function () {
            var accepted = shadowLib.createAccepted(thingState, dbUpdates);
            accepted.clientToken = clientToken;
            publish(acceptedTopic, accepted);

            if (thingState.state && thingState.state.desired) {
              var delta = shadowLib.createDeltaResponse(dbUpdates);
              delta.clientToken = clientToken;
              publish(deltaTopic, delta);
            }

            var documents = shadowLib.createDocumentsResponse(storedShadow, dbUpdates, thingState);
            documents.clientToken = clientToken;
            publish(documentsTopic, documents);
          });
      })
      .catch(function (err) {
        publish(rejectedTopic, { code: 500, message: err.message || JSON.stringify(err), clientToken: clientToken });
      });
  }

  // ── DELETE ────────────────────────────────────────────────────────────────────

  function handleDelete(topic, msg) {
    console.log("DELETE on topic " + topic);
    var thingName     = mqttLib.getThingNameFromTopic(topic);
    var clientToken   = tryParseClientToken(msg.payload);
    var acceptedTopic = mqttLib.addThingNameToTopic(shadowLib.DELETE_CLASSIC_SHADOW_ACCEPTED_TOPIC, thingName);
    var rejectedTopic = mqttLib.addThingNameToTopic(shadowLib.DELETE_CLASSIC_SHADOW_REJECTED_TOPIC, thingName);

    shadowLib.retrieveShadow("", thingName)
      .then(function (result) {
        if (result.DATA.length === 0) {
          publish(rejectedTopic, { code: 404, message: "No shadow for " + thingName, clientToken: clientToken });
          return;
        }
        return shadowLib.deleteShadow("", thingName)
          .then(function () {
            publish(acceptedTopic, { version: result.DATA[0].version, clientToken: clientToken });
          });
      })
      .catch(function (err) {
        publish(rejectedTopic, { code: 500, message: err.message || JSON.stringify(err), clientToken: clientToken });
      });
  }

  // ── NAMED GET ─────────────────────────────────────────────────────────────────

  function handleNamedGet(topic, msg) {
    console.log("NAMED GET on topic " + topic);
    var thingName   = mqttLib.getThingNameFromTopic(topic);
    var shadowName  = mqttLib.getShadowNameFromTopic(topic);
    var clientToken = tryParseClientToken(msg.payload);
    var acceptedTopic = mqttLib.addShadowNameToTopic(mqttLib.addThingNameToTopic(shadowLib.GET_NAMED_SHADOW_ACCEPTED_TOPIC, thingName), shadowName);
    var rejectedTopic = mqttLib.addShadowNameToTopic(mqttLib.addThingNameToTopic(shadowLib.GET_NAMED_SHADOW_REJECTED_TOPIC, thingName), shadowName);

    shadowLib.retrieveShadow(shadowName, thingName)
      .then(function (result) {
        if (result.DATA.length > 0) {
          var payload = shadowLib.createShadowFromRow(result.DATA[0]);
          payload.clientToken = clientToken;
          publish(acceptedTopic, payload);
        } else {
          publish(rejectedTopic, { code: 404, message: "No shadow '" + shadowName + "' for " + thingName, clientToken: clientToken });
        }
      })
      .catch(function (err) {
        publish(rejectedTopic, { code: 500, message: err.message || JSON.stringify(err), clientToken: clientToken });
      });
  }

  // ── NAMED UPDATE ──────────────────────────────────────────────────────────────

  function handleNamedUpdate(topic, msg) {
    console.log("NAMED UPDATE on topic " + topic);
    var thingName   = mqttLib.getThingNameFromTopic(topic);
    var shadowName  = mqttLib.getShadowNameFromTopic(topic);
    var clientToken = tryParseClientToken(msg.payload);
    var thingState  = JSON.parse(msg.payload);
    var now         = new Date().toISOString();

    var acceptedTopic  = mqttLib.addShadowNameToTopic(mqttLib.addThingNameToTopic(shadowLib.UPDATE_NAMED_SHADOW_ACCEPTED_TOPIC,  thingName), shadowName);
    var rejectedTopic  = mqttLib.addShadowNameToTopic(mqttLib.addThingNameToTopic(shadowLib.UPDATE_NAMED_SHADOW_REJECTED_TOPIC,  thingName), shadowName);
    var deltaTopic     = mqttLib.addShadowNameToTopic(mqttLib.addThingNameToTopic(shadowLib.UPDATE_NAMED_SHADOW_DELTA_TOPIC,     thingName), shadowName);
    var documentsTopic = mqttLib.addShadowNameToTopic(mqttLib.addThingNameToTopic(shadowLib.UPDATE_NAMED_SHADOW_DOCUMENTS_TOPIC, thingName), shadowName);

    shadowLib.retrieveShadow(shadowName, thingName)
      .then(function (result) {
        var storedShadow = result.DATA.length > 0
          ? result.DATA[0]
          : { thing_name: thingName, name: shadowName, last_updated: now, version: 0,
              reported_state: {}, reported_metadata: {}, desired_state: {}, desired_metadata: {} };

        var dbUpdates = { thing_name: thingName, name: shadowName, last_updated: now };
        shadowLib.cloneDbShadow(storedShadow, dbUpdates);

        if (thingState.state && thingState.state.reported)
          shadowLib.processUpdatesFromDevice(thingState, dbUpdates);
        if (thingState.state && thingState.state.desired)
          shadowLib.processUpdatesFromClient(thingState, dbUpdates);

        return shadowLib.upsertShadow(dbUpdates)
          .then(function () {
            var accepted = shadowLib.createAccepted(thingState, dbUpdates);
            accepted.clientToken = clientToken;
            publish(acceptedTopic, accepted);

            if (thingState.state && thingState.state.desired) {
              var delta = shadowLib.createDeltaResponse(dbUpdates);
              delta.clientToken = clientToken;
              publish(deltaTopic, delta);
            }

            var documents = shadowLib.createDocumentsResponse(storedShadow, dbUpdates, thingState);
            documents.clientToken = clientToken;
            publish(documentsTopic, documents);
          });
      })
      .catch(function (err) {
        publish(rejectedTopic, { code: 500, message: err.message || JSON.stringify(err), clientToken: clientToken });
      });
  }

  // ── NAMED DELETE ──────────────────────────────────────────────────────────────

  function handleNamedDelete(topic, msg) {
    console.log("NAMED DELETE on topic " + topic);
    var thingName   = mqttLib.getThingNameFromTopic(topic);
    var shadowName  = mqttLib.getShadowNameFromTopic(topic);
    var clientToken = tryParseClientToken(msg.payload);
    var acceptedTopic = mqttLib.addShadowNameToTopic(mqttLib.addThingNameToTopic(shadowLib.DELETE_NAMED_SHADOW_ACCEPTED_TOPIC, thingName), shadowName);
    var rejectedTopic = mqttLib.addShadowNameToTopic(mqttLib.addThingNameToTopic(shadowLib.DELETE_NAMED_SHADOW_REJECTED_TOPIC, thingName), shadowName);

    shadowLib.retrieveShadow(shadowName, thingName)
      .then(function (result) {
        if (result.DATA.length === 0) {
          publish(rejectedTopic, { code: 404, message: "No shadow '" + shadowName + "' for " + thingName, clientToken: clientToken });
          return;
        }
        return shadowLib.deleteShadow(shadowName, thingName)
          .then(function () {
            publish(acceptedTopic, { version: result.DATA[0].version, clientToken: clientToken });
          });
      })
      .catch(function (err) {
        publish(rejectedTopic, { code: 500, message: err.message || JSON.stringify(err), clientToken: clientToken });
      });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────────

  function publish(topic, payload) {
    client.publish(topic, JSON.stringify(payload))
      .then(function () { console.log("published to " + topic); })
      .catch(function (err) { console.error("publish failed on " + topic + ": " + err.message); });
  }

  function tryParseClientToken(payloadStr) {
    try { return JSON.parse(payloadStr).clientToken; } catch (e) { return undefined; }
  }
}
