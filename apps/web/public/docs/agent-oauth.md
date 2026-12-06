# OAuth for QR-Stu agents

Use this flow to list QR codes in one workspace that the signed-in user chooses. The single scope is `qr:list`. Results are limited to QR names, identifiers, types, statuses and timestamps.

## Discover the endpoints

1. Read [protected resource metadata](/.well-known/oauth-protected-resource/api/agent/qr). Its `resource` is the QR list URL and `authorization_servers` identifies the issuer.
2. Read the issuer's [authorization server metadata](/.well-known/oauth-authorization-server) for the authorization, token and public key URLs.
3. Use the [OpenAPI description](/docs/api/openapi.json) for response fields.

## Authorize a client

The public client ID `qrstu-local-agent` is available to installed agents. Bind a temporary HTTP listener to `127.0.0.1` or `::1` and use `http://127.0.0.1:<port>/oauth/callback` or its IPv6 equivalent as the redirect URI. Use the exact same URI in the authorization and token requests. Hosted agents need an explicitly registered HTTPS callback and exchange the code from their backend.

1. Generate a random state and a PKCE verifier. Compute an S256 challenge as the unpadded base64url SHA-256 of the verifier.
2. Open the discovered authorization URL in the user's browser with `response_type=code`, `client_id`, `redirect_uri`, `scope=qr:list`, `state`, `code_challenge`, and `code_challenge_method=S256`. You may also send `resource` with the exact URL from the protected resource metadata.
3. The user signs in, selects a workspace and approves. Validate the returned `state` and `iss` against the original state and issuer. Stop if the callback carries an `error`.
4. Within two minutes, POST an `application/x-www-form-urlencoded` body to the discovered token URL with `grant_type=authorization_code`, `client_id`, `code`, `redirect_uri`, and `code_verifier`. The authorization code can be redeemed once. This public-client flow uses no client secret.
5. Send `Authorization: Bearer <access_token>` on a GET to the resource URL. Each page contains up to 50 records, including archived QR codes. When `next_cursor` is a UUID, pass it as `?cursor=<next_cursor>` for the next page. Keep the token out of URLs and logs.

The access token expires after ten minutes. Start authorization again when it expires. Each request requires the authorizing session to remain active and the user to still have QR read access in the selected workspace.
