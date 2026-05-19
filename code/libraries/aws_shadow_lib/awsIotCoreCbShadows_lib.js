/**
 * Type: Library
 * Description: Shadow CRUD and response builders for the awsIotCoreCbShadows collection.
 */

function awsIotCoreCbShadows_lib() {

  var col = ClearBladeAsync.Collection({ collectionName: "awsIotCoreCbShadows" });

  // ── Topic constants ──────────────────────────────────────────────────────────

  var GET_CLASSIC_SHADOW_TOPIC              = "$aws/things/+/shadow/get";
  var GET_CLASSIC_SHADOW_ACCEPTED_TOPIC     = "$aws/things/+/shadow/get/accepted";
  var GET_CLASSIC_SHADOW_REJECTED_TOPIC     = "$aws/things/+/shadow/get/rejected";

  var UPDATE_CLASSIC_SHADOW_TOPIC           = "$aws/things/+/shadow/update";
  var UPDATE_CLASSIC_SHADOW_ACCEPTED_TOPIC  = "$aws/things/+/shadow/update/accepted";
  var UPDATE_CLASSIC_SHADOW_REJECTED_TOPIC  = "$aws/things/+/shadow/update/rejected";
  var UPDATE_CLASSIC_SHADOW_DELTA_TOPIC     = "$aws/things/+/shadow/update/delta";
  var UPDATE_CLASSIC_SHADOW_DOCUMENTS_TOPIC = "$aws/things/+/shadow/update/documents";

  var DELETE_CLASSIC_SHADOW_TOPIC           = "$aws/things/+/shadow/delete";
  var DELETE_CLASSIC_SHADOW_ACCEPTED_TOPIC  = "$aws/things/+/shadow/delete/accepted";
  var DELETE_CLASSIC_SHADOW_REJECTED_TOPIC  = "$aws/things/+/shadow/delete/rejected";

  var GET_NAMED_SHADOW_TOPIC              = "$aws/things/+/shadow/name/+/get";
  var GET_NAMED_SHADOW_ACCEPTED_TOPIC     = "$aws/things/+/shadow/name/+/get/accepted";
  var GET_NAMED_SHADOW_REJECTED_TOPIC     = "$aws/things/+/shadow/name/+/get/rejected";

  var UPDATE_NAMED_SHADOW_TOPIC           = "$aws/things/+/shadow/name/+/update";
  var UPDATE_NAMED_SHADOW_ACCEPTED_TOPIC  = "$aws/things/+/shadow/name/+/update/accepted";
  var UPDATE_NAMED_SHADOW_REJECTED_TOPIC  = "$aws/things/+/shadow/name/+/update/rejected";
  var UPDATE_NAMED_SHADOW_DELTA_TOPIC     = "$aws/things/+/shadow/name/+/update/delta";
  var UPDATE_NAMED_SHADOW_DOCUMENTS_TOPIC = "$aws/things/+/shadow/name/+/update/documents";

  var DELETE_NAMED_SHADOW_TOPIC           = "$aws/things/+/shadow/name/+/delete";
  var DELETE_NAMED_SHADOW_ACCEPTED_TOPIC  = "$aws/things/+/shadow/name/+/delete/accepted";
  var DELETE_NAMED_SHADOW_REJECTED_TOPIC  = "$aws/things/+/shadow/name/+/delete/rejected";

  // ── Collection operations ────────────────────────────────────────────────────

  function retrieveShadow(shadowName, thingName) {
    return col.fetch(
      ClearBladeAsync.Query()
        .equalTo("name", shadowName)
        .equalTo("thing_name", thingName)
    );
  }

  function deleteShadow(shadowName, thingName) {
    return col.remove(
      ClearBladeAsync.Query()
        .equalTo("name", shadowName)
        .equalTo("thing_name", thingName)
    );
  }

  function upsertShadow(shadowRow) {
    return new Promise(function (resolve, reject) {
      retrieveShadow(shadowRow.name, shadowRow.thing_name)
        .then(function (shadowData) {
          if (shadowData.DATA.length > 0) {
            return col.update(
              ClearBladeAsync.Query()
                .equalTo("name", shadowRow.name)
                .equalTo("thing_name", shadowRow.thing_name),
              shadowRow
            );
          } else {
            return col.create(shadowRow);
          }
        })
        .then(function (results) { resolve(results); })
        .catch(function (error) { reject(error); });
    });
  }

  // ── Response builders ────────────────────────────────────────────────────────

  function createShadowFromRow(dbRow) {
    var shadow = {
      timestamp: Math.floor(new Date(dbRow.last_updated).getTime() / 1000),
      version: dbRow.version,
      state: {},
      metadata: {}
    };
    if (dbRow.reported_state && Object.keys(dbRow.reported_state).length > 0)
      shadow.state.reported = dbRow.reported_state;
    if (dbRow.desired_state && Object.keys(dbRow.desired_state).length > 0)
      shadow.state.desired = dbRow.desired_state;
    if (dbRow.reported_metadata && Object.keys(dbRow.reported_metadata).length > 0)
      shadow.metadata.reported = dbRow.reported_metadata;
    if (dbRow.desired_metadata && Object.keys(dbRow.desired_metadata).length > 0)
      shadow.metadata.desired = dbRow.desired_metadata;
    return shadow;
  }

  function cloneDbShadow(dbRow, clone) {
    clone.version = dbRow.version ? dbRow.version + 1 : 1;
    clone.reported_state    = JSON.parse(JSON.stringify(dbRow.reported_state    || {}));
    clone.reported_metadata = JSON.parse(JSON.stringify(dbRow.reported_metadata || {}));
    clone.desired_state     = JSON.parse(JSON.stringify(dbRow.desired_state     || {}));
    clone.desired_metadata  = JSON.parse(JSON.stringify(dbRow.desired_metadata  || {}));
  }

  function processUpdatesFromDevice(thingState, dbUpdates) {
    var updateTime = Math.floor(new Date(dbUpdates.last_updated || new Date()).getTime() / 1000);
    Object.keys(thingState.state.reported).forEach(function (key) {
      if (!dbUpdates.reported_metadata) dbUpdates.reported_metadata = {};
      if (!dbUpdates.reported_state)    dbUpdates.reported_state    = {};
      if (!dbUpdates.desired_metadata)  dbUpdates.desired_metadata  = {};
      if (!dbUpdates.desired_state)     dbUpdates.desired_state     = {};

      if (!dbUpdates.reported_metadata[key] ||
          dbUpdates.reported_state[key] !== thingState.state.reported[key]) {
        dbUpdates.reported_state[key]    = thingState.state.reported[key];
        dbUpdates.reported_metadata[key] = { timestamp: updateTime };
      }

      // If reported now matches desired, remove from desired
      if (Object.prototype.hasOwnProperty.call(dbUpdates.desired_state, key) &&
          dbUpdates.desired_state[key] === thingState.state.reported[key]) {
        delete dbUpdates.desired_state[key];
      }
    });
  }

  function processUpdatesFromClient(thingState, dbUpdates) {
    var updateTime = Math.floor(new Date(dbUpdates.last_updated || new Date()).getTime() / 1000);
    if (!dbUpdates.desired_metadata) dbUpdates.desired_metadata = {};
    if (!dbUpdates.desired_state)    dbUpdates.desired_state    = {};
    Object.keys(thingState.state.desired).forEach(function (key) {
      dbUpdates.desired_state[key]    = thingState.state.desired[key];
      dbUpdates.desired_metadata[key] = { timestamp: updateTime };
    });
  }

  function createAccepted(thingState, dbUpdates) {
    var accepted = {
      state: thingState.state,
      metadata: {},
      version: dbUpdates.version,
      timestamp: Math.floor(new Date(dbUpdates.last_updated || new Date()).getTime() / 1000)
    };
    if (thingState.state.desired) {
      accepted.metadata.desired = {};
      Object.keys(thingState.state.desired).forEach(function (key) {
        if (dbUpdates.desired_metadata)
          accepted.metadata.desired[key] = dbUpdates.desired_metadata[key];
      });
    } else if (thingState.state.reported) {
      accepted.metadata.reported = {};
      Object.keys(thingState.state.reported).forEach(function (key) {
        if (dbUpdates.reported_metadata)
          accepted.metadata.reported[key] = dbUpdates.reported_metadata[key];
      });
    }
    return accepted;
  }

  function createDeltaResponse(dbUpdates) {
    var delta = {
      state: {},
      metadata: {},
      timestamp: Math.floor(new Date(dbUpdates.last_updated || new Date()).getTime() / 1000),
      version: dbUpdates.version
    };
    Object.keys(dbUpdates.desired_state || {}).forEach(function (key) {
      if (!dbUpdates.reported_state ||
          dbUpdates.desired_state[key] !== dbUpdates.reported_state[key]) {
        delta.state[key] = dbUpdates.desired_state[key];
      }
      if (dbUpdates.desired_metadata && dbUpdates.desired_metadata[key])
        delta.metadata[key] = dbUpdates.desired_metadata[key];
    });
    return delta;
  }

  function createDocumentsResponse(storedState, dbUpdates, thingState) {
    var documents = {
      previous: { state: { reported: {} }, metadata: { reported: {} }, version: storedState.version || 0 },
      current:  { state: { reported: {} }, metadata: { reported: {} }, version: dbUpdates.version   || 0 }
    };

    var keys = thingState.state.desired
      ? Object.keys(thingState.state.desired)
      : (thingState.state.reported ? Object.keys(thingState.state.reported) : []);

    if (thingState.state.desired) {
      documents.previous.state.desired     = {};
      documents.previous.metadata.desired  = {};
      documents.current.state.desired      = {};
      documents.current.metadata.desired   = {};
      documents.previous.state.delta       = createDeltaResponse(storedState).state;
      documents.current.state.delta        = createDeltaResponse(dbUpdates).state;
    }

    keys.forEach(function (key) {
      if (storedState.reported_state && storedState.reported_state[key] !== undefined)
        documents.previous.state.reported[key]    = storedState.reported_state[key];
      if (storedState.reported_metadata && storedState.reported_metadata[key])
        documents.previous.metadata.reported[key] = storedState.reported_metadata[key];
      if (dbUpdates.reported_state && dbUpdates.reported_state[key] !== undefined)
        documents.current.state.reported[key]     = dbUpdates.reported_state[key];
      if (dbUpdates.reported_metadata && dbUpdates.reported_metadata[key])
        documents.current.metadata.reported[key]  = dbUpdates.reported_metadata[key];

      if (thingState.state.desired) {
        if (storedState.desired_state && storedState.desired_state[key] !== undefined)
          documents.previous.state.desired[key]    = storedState.desired_state[key];
        if (storedState.desired_metadata && storedState.desired_metadata[key])
          documents.previous.metadata.desired[key] = storedState.desired_metadata[key];
        if (dbUpdates.desired_state && dbUpdates.desired_state[key] !== undefined)
          documents.current.state.desired[key]     = dbUpdates.desired_state[key];
        if (dbUpdates.desired_metadata && dbUpdates.desired_metadata[key])
          documents.current.metadata.desired[key]  = dbUpdates.desired_metadata[key];
      }
    });

    return documents;
  }

  return {
    DELETE_CLASSIC_SHADOW_TOPIC:           DELETE_CLASSIC_SHADOW_TOPIC,
    DELETE_CLASSIC_SHADOW_ACCEPTED_TOPIC:  DELETE_CLASSIC_SHADOW_ACCEPTED_TOPIC,
    DELETE_CLASSIC_SHADOW_REJECTED_TOPIC:  DELETE_CLASSIC_SHADOW_REJECTED_TOPIC,
    GET_CLASSIC_SHADOW_TOPIC:              GET_CLASSIC_SHADOW_TOPIC,
    GET_CLASSIC_SHADOW_ACCEPTED_TOPIC:     GET_CLASSIC_SHADOW_ACCEPTED_TOPIC,
    GET_CLASSIC_SHADOW_REJECTED_TOPIC:     GET_CLASSIC_SHADOW_REJECTED_TOPIC,
    UPDATE_CLASSIC_SHADOW_TOPIC:           UPDATE_CLASSIC_SHADOW_TOPIC,
    UPDATE_CLASSIC_SHADOW_ACCEPTED_TOPIC:  UPDATE_CLASSIC_SHADOW_ACCEPTED_TOPIC,
    UPDATE_CLASSIC_SHADOW_REJECTED_TOPIC:  UPDATE_CLASSIC_SHADOW_REJECTED_TOPIC,
    UPDATE_CLASSIC_SHADOW_DELTA_TOPIC:     UPDATE_CLASSIC_SHADOW_DELTA_TOPIC,
    UPDATE_CLASSIC_SHADOW_DOCUMENTS_TOPIC: UPDATE_CLASSIC_SHADOW_DOCUMENTS_TOPIC,
    GET_NAMED_SHADOW_TOPIC:              GET_NAMED_SHADOW_TOPIC,
    GET_NAMED_SHADOW_ACCEPTED_TOPIC:     GET_NAMED_SHADOW_ACCEPTED_TOPIC,
    GET_NAMED_SHADOW_REJECTED_TOPIC:     GET_NAMED_SHADOW_REJECTED_TOPIC,
    UPDATE_NAMED_SHADOW_TOPIC:           UPDATE_NAMED_SHADOW_TOPIC,
    UPDATE_NAMED_SHADOW_ACCEPTED_TOPIC:  UPDATE_NAMED_SHADOW_ACCEPTED_TOPIC,
    UPDATE_NAMED_SHADOW_REJECTED_TOPIC:  UPDATE_NAMED_SHADOW_REJECTED_TOPIC,
    UPDATE_NAMED_SHADOW_DELTA_TOPIC:     UPDATE_NAMED_SHADOW_DELTA_TOPIC,
    UPDATE_NAMED_SHADOW_DOCUMENTS_TOPIC: UPDATE_NAMED_SHADOW_DOCUMENTS_TOPIC,
    DELETE_NAMED_SHADOW_TOPIC:           DELETE_NAMED_SHADOW_TOPIC,
    DELETE_NAMED_SHADOW_ACCEPTED_TOPIC:  DELETE_NAMED_SHADOW_ACCEPTED_TOPIC,
    DELETE_NAMED_SHADOW_REJECTED_TOPIC:  DELETE_NAMED_SHADOW_REJECTED_TOPIC,
    retrieveShadow:           retrieveShadow,
    deleteShadow:             deleteShadow,
    upsertShadow:             upsertShadow,
    createShadowFromRow:      createShadowFromRow,
    cloneDbShadow:            cloneDbShadow,
    processUpdatesFromDevice: processUpdatesFromDevice,
    processUpdatesFromClient: processUpdatesFromClient,
    createAccepted:           createAccepted,
    createDeltaResponse:      createDeltaResponse,
    createDocumentsResponse:  createDocumentsResponse
  };
}
