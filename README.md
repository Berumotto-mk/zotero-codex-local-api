# Codex Local API for Zotero

This local Zotero extension adds a small automation API to Zotero's existing
loopback-only Connector server at `http://127.0.0.1:23119`.

## Install

Download the latest `.xpi` from GitHub Releases:

https://github.com/Berumotto-mk/zotero-codex-local-api/releases

Then open Zotero and choose `Tools -> Plugins`, click the gear menu, select
`Install Plugin From File`, and choose the downloaded `.xpi`.

## Endpoints

### Health check

```http
GET /codex/ping
X-Zotero-Connector-API-Version: 3
```

### Ensure a collection exists

Creates the collection when missing and returns the existing collection when
the same name already exists under the same parent.

```http
POST /codex/collections/ensure
Content-Type: application/json
X-Zotero-Connector-API-Version: 3

{
  "name": "Realtime-VLA",
  "parentKey": "83Z74EP7"
}
```

`parentKey` may be omitted to create a top-level collection. `libraryID`
defaults to the current user's library.

### Add existing items to a collection

```http
POST /codex/items/add-to-collection
Content-Type: application/json
X-Zotero-Connector-API-Version: 3

{
  "collectionKey": "NEWCOLLECTIONKEY",
  "itemKeys": ["5GH3I7R9", "IBCJSWL6"]
}
```

## Security

The extension does not open a new network listener. It registers endpoints
with Zotero's built-in Connector server, which listens on the local loopback
interface. Requests from browser-like clients must include
`X-Zotero-Connector-API-Version: 3`, matching Zotero's connector protection.
Mutating endpoints accept only `application/json`, preventing ordinary
cross-origin browser form submissions.

## Installation

Install or update from the release `.xpi` through Zotero's plugin manager or
Zotero's AddonManager. Remove the extension from Zotero's plugin manager to
uninstall.
