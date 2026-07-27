const API_PREFIX = "/codex";
const REGISTERED_PATHS = [
  API_PREFIX + "/ping",
  API_PREFIX + "/collections/ensure",
  API_PREFIX + "/items/add-to-collection"
];

function jsonResponse(status, value) {
  return [status, "application/json; charset=utf-8", JSON.stringify(value)];
}

function errorResponse(status, code, message) {
  return jsonResponse(status, { ok: false, error: code, message });
}

function getRequestData(requestData) {
  if (!requestData) return {};
  return requestData.data || requestData;
}

function getCollectionByKey(key, libraryID) {
  if (!key) return null;
  return Zotero.Collections.getByLibraryAndKey(libraryID, key);
}

function collectionResult(collection, created) {
  return {
    ok: true,
    created,
    collection: {
      id: collection.id,
      key: collection.key,
      name: collection.name,
      libraryID: collection.libraryID,
      parentID: collection.parentID || null,
      parentKey: collection.parentKey || null
    }
  };
}

function PingEndpoint() {}
PingEndpoint.prototype = {
  supportedMethods: ["GET"],
  init: async function (_requestData) {
    return jsonResponse(200, {
      ok: true,
      service: "codex-local-api",
      version: "1.0.2",
      zoteroVersion: Zotero.version
    });
  }
};

function EnsureCollectionEndpoint() {}
EnsureCollectionEndpoint.prototype = {
  supportedMethods: ["POST"],
  supportedDataTypes: ["application/json"],
  init: async function (requestData) {
    try {
      const data = getRequestData(requestData);
      const name = typeof data.name === "string" ? data.name.trim() : "";
      const parentKey = typeof data.parentKey === "string" ? data.parentKey.trim() : "";
      const libraryID = Number.isInteger(data.libraryID)
        ? data.libraryID
        : Zotero.Libraries.userLibraryID;

      if (!name) {
        return errorResponse(400, "INVALID_NAME", "name must be a non-empty string");
      }
      if (name.length > 255) {
        return errorResponse(400, "INVALID_NAME", "name must be at most 255 characters");
      }

      let parent = null;
      if (parentKey) {
        parent = getCollectionByKey(parentKey, libraryID);
        if (!parent || parent.deleted) {
          return errorResponse(404, "PARENT_NOT_FOUND", "No active parent collection has that key");
        }
      }

      const siblings = parent
        ? Zotero.Collections.getByParent(parent.id, false, false)
        : Zotero.Collections.getByLibrary(libraryID, false, false);
      const existing = siblings.find(
        collection => collection.name.localeCompare(name, undefined, { sensitivity: "accent" }) === 0
      );
      if (existing) {
        return jsonResponse(200, collectionResult(existing, false));
      }

      const collection = new Zotero.Collection();
      collection.libraryID = libraryID;
      collection.name = name;
      if (parent) {
        collection.parentID = parent.id;
      }
      await collection.saveTx();
      return jsonResponse(200, collectionResult(collection, true));
    }
    catch (error) {
      Zotero.logError(error);
      return errorResponse(500, "INTERNAL_ERROR", String(error));
    }
  }
};

function AddItemsToCollectionEndpoint() {}
AddItemsToCollectionEndpoint.prototype = {
  supportedMethods: ["POST"],
  supportedDataTypes: ["application/json"],
  init: async function (requestData) {
    try {
      const data = getRequestData(requestData);
      const collectionKey = typeof data.collectionKey === "string"
        ? data.collectionKey.trim()
        : "";
      const itemKeys = Array.isArray(data.itemKeys)
        ? [...new Set(data.itemKeys.filter(key => typeof key === "string" && key.trim()).map(key => key.trim()))]
        : [];
      const libraryID = Number.isInteger(data.libraryID)
        ? data.libraryID
        : Zotero.Libraries.userLibraryID;

      if (!collectionKey || !itemKeys.length) {
        return errorResponse(
          400,
          "INVALID_REQUEST",
          "collectionKey and a non-empty itemKeys array are required"
        );
      }

      const collection = getCollectionByKey(collectionKey, libraryID);
      if (!collection || collection.deleted) {
        return errorResponse(404, "COLLECTION_NOT_FOUND", "No active collection has that key");
      }

      const added = [];
      const missing = [];
      await Zotero.DB.executeTransaction(async function () {
        for (const key of itemKeys) {
          const item = Zotero.Items.getByLibraryAndKey(libraryID, key);
          if (!item || item.deleted) {
            missing.push(key);
            continue;
          }
          item.addToCollection(collection.id);
          await item.save({ skipDateModifiedUpdate: true });
          added.push(key);
        }
      });

      return jsonResponse(200, {
        ok: true,
        collectionKey,
        added,
        missing
      });
    }
    catch (error) {
      Zotero.logError(error);
      return errorResponse(500, "INTERNAL_ERROR", String(error));
    }
  }
};

async function startup() {
  Zotero.Server.Endpoints[API_PREFIX + "/ping"] = PingEndpoint;
  Zotero.Server.Endpoints[API_PREFIX + "/collections/ensure"] = EnsureCollectionEndpoint;
  Zotero.Server.Endpoints[API_PREFIX + "/items/add-to-collection"] = AddItemsToCollectionEndpoint;
  Zotero.debug("Codex Local API: endpoints registered");
}

function shutdown() {
  for (const path of REGISTERED_PATHS) {
    delete Zotero.Server.Endpoints[path];
  }
  Zotero.debug("Codex Local API: endpoints unregistered");
}

function install() {}
function uninstall() {}
