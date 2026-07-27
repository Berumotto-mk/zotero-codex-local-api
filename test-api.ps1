$ErrorActionPreference = "Stop"

$baseUrl = "http://127.0.0.1:23119/codex"
$headers = @{
    "X-Zotero-Connector-API-Version" = "3"
}

$health = Invoke-RestMethod -Uri "$baseUrl/ping" -Method Get -Headers $headers
$health | ConvertTo-Json -Depth 5

$collectionBody = @{
    name = "Realtime-VLA"
    parentKey = "83Z74EP7"
} | ConvertTo-Json

$collection = Invoke-RestMethod `
    -Uri "$baseUrl/collections/ensure" `
    -Method Post `
    -Headers $headers `
    -ContentType "application/json" `
    -Body $collectionBody
$collection | ConvertTo-Json -Depth 5

$membershipBody = @{
    collectionKey = $collection.collection.key
    itemKeys = @("5GH3I7R9", "IBCJSWL6")
} | ConvertTo-Json

$membership = Invoke-RestMethod `
    -Uri "$baseUrl/items/add-to-collection" `
    -Method Post `
    -Headers $headers `
    -ContentType "application/json" `
    -Body $membershipBody
$membership | ConvertTo-Json -Depth 5
