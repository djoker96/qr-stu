# QR-Stu Public Guides API

`GET /api/guides` returns the title, description and canonical URL of each published QR-Stu guide. The endpoint requires no account or API key.

- `GET /api/guides?locale=en` lists English guides. English is the default.
- `GET /api/guides?locale=vi` lists Vietnamese guides.
- An unsupported `locale` returns HTTP 400.

Use the [OpenAPI description](/docs/api/openapi.json) for the response schema. The [health endpoint](/api/health) reports service availability.

For delegated access to a workspace QR list, see the [OAuth guide for agents](/docs/agent-oauth.md).
