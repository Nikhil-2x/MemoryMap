# Security and privacy

Photograph locations can reveal where someone lives, so the application stores little, keeps it private
and says what it does.

## Authentication

- Passwords are hashed with bcrypt (cost 12). They are limited to 72 bytes, as bcrypt ignores the rest.
- Sessions are HS256 tokens in an `HttpOnly`, `SameSite=Strict` cookie, valid for `SESSION_DAYS` (7). The
  cookie is `Secure` when `APP_ORIGIN` is https. The accepted algorithm is fixed, so unsigned tokens fail.
- An unknown email and a wrong password give the same answer, after similar work.
- Changes requested from another origin are refused (`rejectCrossSite`), as a second layer behind
  `SameSite`. CORS is not enabled at all: the client is always on the same origin.

## Authorisation

Every query is filtered by the session's user. Records owned by someone else return 404, exactly like
records that do not exist. Integration tests try every photograph and memory endpoint as another user.

## Uploads

1. One file per request, capped at `MAX_UPLOAD_BYTES` while it is being received.
2. The format is taken from the leading bytes. Extensions and declared types are ignored, and nothing
   but JPEG, PNG and WebP reaches the image library.
3. Dimensions are read before decoding, and images over 50 megapixels are refused.
4. The image is fully decoded, which rejects damaged files.
5. Two images are decoded at once and twenty may wait. Beyond that the server answers 429.

Uploads are never written to disk, executed or served back. Users receive only re-encoded WebP images,
with `nosniff`. Remote image URLs are not accepted.

## Location and metadata

- Only the capture date, UTC offset, GPS position, and camera make and model are read from EXIF.
- GPS can be discarded for one upload or by default. It is then never written to the database.
- Previews contain no metadata. Tests check this on generated files that do contain GPS.
- Positions can be corrected or cleared at any time.
- The upload dialog and the Settings page explain all of this.

The map provider receives ordinary tile requests: an IP address, the site's origin and the area in view.
Because the map zooms to the photographs, the viewed area can hint at where they were taken. The
provider never receives photographs, titles or exact coordinates.

## Rate limits (per 15 minutes)

| Scope                                             | Limit |
| ------------------------------------------------- | ----- |
| Failed sign-ins and registrations, per IP address | 20    |
| Uploads, per account                              | 150   |
| All API requests, per IP address                  | 3,000 |

## Other measures

Helmet sets a Content Security Policy that allows only this origin and the configured map provider.
Unexpected errors return a generic message. Logs contain the method, path and error, never bodies,
queries, passwords or tokens. Search text is escaped before it is used as a pattern. `.env` and image
files are ignored by Git, except the documentation screenshots.

## Deploying

- Set `NODE_ENV=production`, a new random `JWT_SECRET`, and `APP_ORIGIN` to the public https address.
- Terminate TLS in front of the server and set `TRUST_PROXY_HOPS` to the number of proxies. If it is
  wrong, the per-IP limits count the proxy or can be evaded.
- Give MongoDB a password, and do not expose it to the internet.
- Never seed a production database. The script refuses, because the demo password is public.

## Known limitations

- Signing out clears the cookie, but a copied token stays valid until it expires. Revocation would need
  a session store or a token version.
- There is no email verification, password reset, second factor or account deletion.
- Registration reveals whether an email already has an account.
- Images and locations are not end-to-end encrypted. Whoever operates the server can read them.
- Rate-limit counters are in memory. They reset on restart and are not shared between servers.
- Up to 22 uploads can be held in memory during processing, besides those still arriving.
- No independent security review has been carried out.
