# QR STUDIO site search

Send a GET request to `/.well-known/search?q={query}` on the QR STUDIO marketing site. Replace `{query}` with URL-encoded keywords or a question.

```sh
curl --get 'https://qr-stu.com/.well-known/search' --data-urlencode 'q=change a QR destination after printing'
```

Responses use `text/markdown` and list up to eight published pages with an excerpt and a link to each source. When a page matches in multiple languages, a preferred language from `Accept-Language` breaks ties. Accent-free Vietnamese searches are supported.

Missing, blank, and oversized queries return HTTP 400. A valid query with no matches returns HTTP 200 and an empty result message.
