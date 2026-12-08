# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

<!-- #region changelog -->

## [0.13.4] - 2026-12-08

### Fixed

- **Signing in completes for clients whose callback redirects again** (#157).
  Browsers check `form-action` at every hop of the redirect chain a form
  submission starts, and Google Gemini's callback on
  `oauth-redirect.googleusercontent.com` redirects on to `gemini.google.com`,
  an origin the hub could not have listed: Authorize did nothing, and a second
  click said the request had expired. A login or consent submission now ends on
  a short hand-off page on the hub, which sends the browser on to the client
  with a refresh and a link instead of a form. Clients that drive the flow
  without a browser follow that page's `<meta http-equiv="refresh">`.

### Security

- The interactive auth pages send `form-action 'self'` and nothing else. They
  used to add the client's redirect origin, which the hand-off page makes
  unnecessary, so a page can no longer submit to any other origin.

## [0.13.3] - 2026-12-08

### Fixed

- **A JSON-RPC error on the keepalive `ping` no longer restarts a healthy
  child** (#149). A 2025-era HTTP server that answers `ping` with `-32601
  Method not found` was closed and entered the restart backoff, up to five
  minutes, even though the reply proves the peer is alive. The supervisor now
  leaves a server that answers with a JSON-RPC error `up`, logs each code once,
  and keeps pinging, so a server that goes away later is still noticed.
  Timeouts, transport failures and a lost session (`-32000`, `-32001`) still
  restart the child. `MCP_PING_INTERVAL_MS=0` disables the probe.

### Security

- The image overwrites npm's vendored `tar` with 7.5.24 (was 7.5.22), which
  fixes CVE-2026-140242. Twenty-one further HIGH advisories in that copy
  (CVE-2026-140118, CVE-2026-140119 and CVE-2026-140229 to CVE-2026-140252) are
  fixed only in tar 8, which npm 12 cannot run on. They are listed in
  `.trivyignore` until 2027-01-31, with the reason: the hub reaches this tar
  only when `npx` unpacks a package that it then runs anyway. The list goes
  once npm ships tar 8.

## [0.13.2] - 2026-12-01

### Security

- `cross-spawn` 7.1.2 (was 7.0.6, GHSA-ghv9-86vm-4v8m, critical). The hub
  starts stdio upstreams through `@modelcontextprotocol/client`, which spawns
  them with `cross-spawn`; below 7.1.0 a crafted argument could inject a
  command on Windows when the upstream command is a batch file. The container
  image runs on Linux and was not affected.

## [0.13.1] - 2026-11-19

### Changed

- `oidc-provider` 9.15.0 (was 9.13.3). It moves the experimental OAuth Client
  ID Metadata Document feature from draft-02 to draft-03, and the provider
  refuses to start while the configuration acknowledges an older draft, so the
  hub now acknowledges `draft-03`. Draft-03 only tightens validation: a client
  ID URL needs a path other than `/`, shared-secret methods are refused in
  `token_endpoint_auth_methods_supported` as well, and a `client_id` equal to
  the issuer is rejected. The hub fetches and checks metadata documents itself,
  so nothing it accepted before is affected.
- `jose` 6.2.17 (was 6.2.16).

## [0.13.0] - 2026-11-17

### Security

- `hono` 4.13.18 (was 4.13.13, GHSA-46wx-v44x-9hh2, GHSA-4m76-xfj5-7975,
  GHSA-h7mg-cq63-vhpq, GHSA-4h7h-rv7c-7m2v, all medium, and
  GHSA-3gg2-335m-rxc6, low) and `@hono/node-server` 2.1.8 (was 2.1.5,
  GHSA-qv5m-9pm6-hqp3 and GHSA-jpvv-r467-5p4w, medium), both pulled in by
  `@modelcontextprotocol/node`.

- **Invisible characters no longer travel in a child's text.** What a child
  writes reaches the person and the model through the hub — elicitation
  prompts, error messages, titles and descriptions in the hub tools, and now
  progress messages — and the filter on the way let C1 controls (NEL, the
  single-byte CSI), U+2028 and U+2029, the Arabic letter mark, the invisible
  operators and the Unicode tag characters through. Tag characters are an
  invisible copy of ASCII: a child could hide an instruction in harmless text
  that a model reads and a person never sees. The filter now removes every
  control character but tab, newline and carriage return, every format
  character, both separators and any lone surrogate half, so removing one can
  no longer join two halves into a character the input never had.
- **A whole-locked server is recycled even when its last unlock ends while it
  starts.** A call admitted just before the end could wake the server, the
  sweep found nothing to recycle yet and forgot it, and the child kept what
  that call left behind until its idle timeout. The sweep now looks again until
  the start has settled, waits for the call, and then puts the server to sleep
  or restarts it.
- The `@modelcontextprotocol/*` ranges start at the versions the hub is tested
  with — `client`, `core` and `server` 2.4.0, `node` 2.1.2, `express` 2.0.2 —
  instead of 2.0.0. The lockfile, and so the image, already had them, but an
  install of the npm package could still settle on an older 2.x that
  GHSA-jm63-cq47-j5jp, GHSA-46jr-4wx8-v453, GHSA-f897-62hf-6gxq,
  GHSA-6prh-2h8m-c8cw, GHSA-6qxp-vccf-f47h or GHSA-rvq5-wwqv-78pq covers.

### Added

- **Progress reaches the client.** A child's `notifications/progress` travels
  back under the token the client chose, through `/<name>/mcp`, `/hub` and
  `mcp-hub-stdio`, at most four a second per call and with its message cleaned
  like any other child text. A `2025-11-25` request that asks for progress is
  answered as an event stream, the only shape that can carry it.
- **`MCP_MAX_CALL_MS`** (default 30 minutes, never below `MCP_CALL_TIMEOUT_MS`)
  bounds a call while `MCP_RESET_TIMEOUT_ON_PROGRESS` lets progress restart the
  deadline. At the bound the call is cancelled at the child.
- `/health` reports `inFlight` per server: the forwarded requests whose answer
  the hub is still waiting for.

### Changed

- **A dropped connection cancels the call at the child.** Before, the child
  finished the work, side effects included, while nobody read the answer — a
  reverse proxy that cuts a long call now stops it.
- A `2025-11-25` POST whose body carries a `progressToken` is answered as
  `text/event-stream` with keep-alive comments instead of JSON. Every other 2025
  answer stays JSON. `MCP_SUBSCRIPTION_KEEPALIVE_MS` sets the interval for every
  answer that is a stream, and `0` turns the comments off there too.
- With `MCP_RESET_TIMEOUT_ON_PROGRESS=true` every forwarded request carries a
  progress token of the hub's own, so a child's progress keeps the call alive
  even when the client asked for none.
- A call that runs out of time fails with "The request ran past the hub's
  deadline." instead of "Request timed out", and leaves a line in the log.

### Fixed

- **A client's cancellation is passed on to the child** (#129). A call the
  client gives up on — by closing the request's stream on `2026-07-28`, with
  `notifications/cancelled` over `mcp-hub-stdio`, or by dropping the connection —
  is cancelled at the child with the hub's own reason, never the client's text,
  and logged with the tool and how long it ran. A child such as imap-mcp stops
  its work instead of holding its connection until the deadline, the call stops
  counting as in flight, and a client that retries no longer stacks abandoned
  calls on one child. The hub's own deadline cancels at the child as well. A
  2025 `notifications/cancelled` over HTTP cannot be matched by a stateless
  hub; see the known gaps and #130.
- **`MCP_RESET_TIMEOUT_ON_PROGRESS=true` had no effect.** The hub never asked
  the child for progress, so progress never restarted the deadline, and never
  reached the client either.
- **The idle sweep put servers to sleep mid-call.** It looked only at when a
  call began, so a call longer than the idle timeout lost its child. A server
  with a call in flight now stays up, and the end of a call restarts the idle
  clock.
- A timeout above `2147483647` ms — `MCP_CALL_TIMEOUT_MS` with one zero too
  many — made every call fail after a millisecond. It is now cut to the longest
  a timer can wait, with a warning, however many digits it has.
- The docs said `HTTP_REQUEST_TIMEOUT_MS` bounds a tool call. It only bounds
  sending the request; for a silent answer the reverse proxy's read timeout is
  the outer limit.

## [0.12.0] - 2026-11-03

### Added

- **Optional two-factor login.** `TWO_FACTOR=totp` with a Base32
  `TOTP_SECRET` adds a code from an authenticator app (TOTP, RFC 6238: SHA-1,
  six digits, 30 seconds) to the password on the OAuth login. A code works
  once, also across the hub and the admin CLI. Wrong codes after a correct
  password pause further attempts, from the fifth one on: 30 seconds,
  doubling, at most an hour. They log their own line, so fail2ban does not ban
  the operator for a typo. With the switch on and the secret missing or
  unusable nobody can sign in, and an unknown `TWO_FACTOR` value stops the
  hub. Admin API tokens are not affected. See the new [two-factor
  login](https://mcp-hub.ni-c.de/guide/two-factor) guide.
- **Servers that stay locked until a person unlocks them.** `"unlock": true`
  in a server's entry locks all of it, and `{ "tools": [...], "maxMinutes": N }`
  locks the named tools and caps an unlock at N minutes (0–240). A call to a
  locked tool gets a link to the hub's unlock page instead of a result. Clients
  that declare URL-mode elicitation get it as such, every other client gets it
  as text with a matching code. The page shows what asked, with its exact
  arguments, and unlocks after the operator password (and the code, with
  two-factor login on) for only this call or 15 minutes to four hours. Only the
  authorization that asked is unlocked, and the link alone unlocks nothing.
  `/unlock` lists open requests and active unlocks with Lock now, and unlocks
  ahead of a call. `list_servers` shows what is locked, `request_unlock` and
  `lock_server` appear on a hub that locks something, and `mcp-hub-admin unlock
  list|grant|revoke` works from the host. When the last unlock of a
  whole-locked server ends, running calls finish and the server is put to sleep
  or restarted. See [locked servers](https://mcp-hub.ni-c.de/guide/unlock).
- `mcp-hub-admin totp init` makes the secret. It shows a QR code in the
  terminal, the setup key and `otpauth://` and `apple-otpauth://` links, and
  prints the environment lines only after a code from the app matched.

### Changed

- Require Node.js 24 or newer. CI tests the latest 24 and 26 LTS releases; Node 22 is no longer supported.
- **Turning two-factor login on signs every connector in once more.** While it
  is on, refresh tokens, authorization codes and browser sessions from a
  sign-in without a code are refused, so a password that leaked earlier opens
  nothing. Already issued access tokens run out within their fifteen minutes.
  The operator session cookie is signed together with the mode, so switching
  it in either direction ends that session too.
- **`unlock` is a reserved server name** now: the unlock pages live under
  `/unlock`. A hub older than 0.12 ignores the `unlock` key and runs such a
  server unlocked, so upgrade before adding it and do not roll back past 0.12
  while servers rely on it.
- Keys a server entry carries that the hub does not know are logged as a
  warning (`has a key the hub ignores: "unlok"`) instead of being ignored in
  silence. They still load.
- The login, consent and upstream pages follow the system colour scheme and
  are light on a light system. With two-factor login on, the login page has a
  code field and answers a wrong password or code with *Wrong password or
  code*.

## [0.11.7] - 2026-10-27

### Security

- `body-parser` 2.4.0 (was 2.3.0, CVE-2026-111181 / GHSA-27r3-jxmh-p828,
  high), pulled in by Express. A compressed request body followed by trailing
  bytes made the decompression stream fail outside the request's error
  handling, so a single request could take the hub down. `qs` 6.17.0 (was
  6.16.0) comes with it, because `body-parser` 2.4.0 asks for it.
- The image overwrites npm's vendored `undici` with 6.29.1 instead of 6.28.1
  (CVE-2026-109869 / GHSA-xjj6-f33q-929c, high). Only the npm CLI inside the
  image uses this copy; the hub's own dependencies were not affected.
- `fast-uri` 3.1.9 (was 3.1.8, GHSA-w74x-v6f9-j3xg, GHSA-wjr9-j795-jxcr,
  GHSA-xhq7-xmqj-769h, GHSA-333x-w4r6-6crp) and `ip-address` 10.7.5 (was
  10.7.2, GHSA-rxp7-6hxx-x8q5). Development dependencies only; neither is in
  the package or the image.

## [0.11.6] - 2026-10-07

### Security

- **Upstream credentials stay with the authorization server that issued
  them** (GHSA-6qxp-vccf-f47h, high). An upstream names its authorization
  server on every discovery, which happens at least once an hour, and the hub
  refreshes, redeems codes and requests client_credentials tokens itself. A
  compromised upstream could therefore name a different authorization server
  and receive the refresh token, a registered or configured client secret, or
  the code being redeemed. The credential record now carries the issuer it
  belongs to. A discovery that names another one is refused before anything is
  sent there, and the server shows `unauthorized`, with both servers named in
  the log. A genuine move is accepted after a logout and a new login:
  `mcp-hub-admin upstream logout <server>`. Records from 0.11.5 or earlier are
  bound to the authorization server named by their cached discovery.
- `@modelcontextprotocol/client`, `core` and `server` 2.3.0 (were 2.1.0), the
  SDK's own fix for the same advisory, which also binds the credentials its
  flows store to their issuer. `@modelcontextprotocol/sdk` 1.32.1 (was 1.30.0),
  pulled in by `@modelcontextprotocol/server-everything` for the tests only.

## [0.11.5] - 2026-10-06

### Security

- `proxy-addr` 2.0.8 (was 2.0.7, GHSA-jqcg-44mw-7w3h, critical). A trust
  subnet written as an IPv4-mapped IPv6 block with a short prefix, such as
  `::ffff:10.0.0.0/8`, matched every IPv4 address. `trustedProxies` is handed
  to Express as `trust proxy`, so with such an entry any client could set its
  own `req.ip` through `X-Forwarded-For` — the key of the per-caller rate limit
  and the address in the consent log. Plain IPv4 notation (`10.0.0.0/8`) was
  never affected.
- `source-map-js` 1.2.2 (was 1.2.1, GHSA-68fv-2mgg-jv7q). A development
  dependency only; it is not in the package or the image.
- The documentation site builds with `vue` and `@vue/server-renderer` 3.5.43
  (was 3.5.41, GHSA-g2v6-rqmx-r4w6). The site renders only its own Markdown at
  build time; neither the package nor the image contains Vue.
- The image overwrites npm's vendored `brace-expansion` with 5.0.11 instead of
  5.0.9 and now also its vendored `undici`, with 6.28.1. npm 12.0.2 pins
  `undici` 6.27.0, and the latest npm, 12.1.0, still ships 6.28.0 and
  `brace-expansion` 5.0.9, which CVE-2026-19534 (`undici`) and CVE-2026-102276
  and CVE-2026-102278 (`brace-expansion`) apply to. Only the npm CLI inside the
  image uses these copies; the hub's own dependencies were not affected.

## [0.11.4] - 2026-09-24

### Security

- **An approval for one server was an approval for all of them.** The login
  and consent pages name the resource a client asks for under *Requested
  access*, but the approval was stored for the client and its redirect URI
  only. While the operator's session lasted, a client approved for
  `/paperless/mcp` could ask for `/hub` and receive a code without any page —
  a token for every server. The approval now records the resources the page
  showed, and a request for any other one brings the page back: *Approve /
  Deny* within a live session, the sign-in page otherwise. Approvals written
  by an older version name no resource, so each connector sees the page once
  more the next time it authorizes; refresh tokens are unaffected.
  `mcp-hub-admin clients list` shows `approvedResources`.
- **A remote upstream's reply had no size limit.** The control plane to an
  upstream's authorization server has capped every response since August; the
  MCP requests themselves read whatever came back, so one `tools/call` answered
  with 300 MiB cost the hub 630 MB of heap, and an event without a line end
  grew without bound in the SDK's SSE parser. Replies are now held to 10 MiB,
  the limit the byte-stream transports apply to one message — a JSON reply as a
  whole, an event stream per event, and a declared `content-length` above it is
  refused before reading. `resources/updated` URIs longer than
  `MCP_SUBSCRIPTION_MAX_URI_BYTES` (8 KiB) are dropped.
- **The consent page could be made to show a different address.** A redirect
  URI such as `https://claude.ai@attacker.example/cb` connects to
  `attacker.example`, and a bidi override or zero-width character in a
  redirect URI or metadata document URL could reorder or hide the host in the
  line the operator reads. Both are refused now, for every scheme and both
  registration mechanisms; percent-encoded bytes are still accepted, and
  values stored earlier are shown with such characters as visible escapes.
- **`/revoke` was not rate-limited.** It runs the same client authentication as
  `/token`, `private_key_jwt` signature checks included, and a client can
  register itself; it now has the same budget as `/token`, counted
  separately so a flood of one cannot starve the other.
- **Requests could drive a crashing server's restarts.** Every request to an
  on-demand server cancelled its crash backoff and reset the give-up count, so
  a client repeating a call restarted a crashing sandbox container at its own
  pace — 30 attempts in 12 seconds instead of 4. A request now waits for the
  scheduled restart; after a give-up the first request retries and further
  ones within the backoff get the last error.
- **DPoP was offered but never checked.** oidc-provider enables it by default,
  so a client that sent a proof received a `DPoP` token that the hub then
  accepted as a plain bearer. It is switched off, which is what the standards
  page already said.
- **Text from a sandbox or an upstream reached the terminal unescaped.** A
  sandbox container's stderr and an upstream authorization server's error text
  in `mcp-hub-admin upstream …` now go through the same escaping as every other
  stranger's text, so an escape sequence or a bare CR can no longer rewrite
  what the operator sees. `LOG_FILE` was not affected.
- **An upstream token with a line break broke its server for good.** A token
  containing CR or LF was stored and then made every request to that server
  fail in `Headers.set()`, while `/health` kept showing it up. Tokens, and the
  RFC 7592 registration token, must now be printable ASCII of at most 16 KiB;
  a malformed one fails the server's authorization instead of being stored,
  and its value is never logged.

Reported by the 2026-09-24 internal review.

### Fixed

- **A wrongly signed JWT cost a signature check.** A bearer shaped like an
  API token is now decoded first and only verified when its algorithm,
  subject and `jti` match a live token, which makes rejecting garbage about
  twenty times cheaper. A valid token is still verified in full, and
  revocation is still checked after verification.
- **`clients revoke` reported 0 refresh tokens.** It counted a map nothing
  writes any more; it now counts the live ones it invalidates. The revocation
  itself was always effective.
- **A character split across two docker frames was garbled** in the sandbox's
  stderr; the stream is now decoded across frame boundaries, and a last line
  without a newline is written out when the container stops instead of being
  dropped.

## [0.11.3] - 2026-09-12

### Security

- **A remote upstream could redirect the hub anywhere.** The MCP requests to
  a remote server — `tools/call`, the event stream, `subscriptions/listen` —
  went out with the platform's default of following every redirect, and
  neither the SDK's transports nor the hub's own fetch wrappers said
  otherwise. An upstream answering with a `Location` on an internal address
  had the hub connect there, send the JSON-RPC body and every configured
  header except `Authorization` and `Cookie`, and read the answer as MCP. The
  guard the authorization server always had now covers the data plane too: a
  redirect is followed only within the origin of the configured `url` (same
  scheme, host and port — `/mcp` to `/mcp/` keeps working), at most three
  times, with the platform's method and body rules; anything else fails the
  request with a reason that names the refused origin and nothing more.
  Reported by the 2026-09-12 internal review.

### Fixed

- **A peer could make the hub copy its input quadratically.** The byte-stream
  transports — `type: "unix"`, `"tcp"` and the docker attach stream — appended
  every chunk to one growing buffer, so a line or a frame delivered in small
  pieces cost the event loop a copy of everything so far, per piece: ten
  megabytes in 4 KiB pieces took close to a second, a 16 MiB docker frame two
  and a half, and a peer chooses its piece size. Both decoders now collect the
  pieces and join them once, which is linear; the existing caps (10 MiB per
  line, 16 MiB per frame) are unchanged, and a property test holds the framing
  identical however the bytes are cut.
- **A remote server that failed to connect was logged as "connection closed".**
  The SDK closes the transport before `connect()` rejects, so the generic
  close reason won the race and the rejection — which names the cause and may
  carry a verdict no restart can fix — was thrown away. The exit is now
  reported once, from the rejection, so a refused redirect, a TLS failure or
  an unauthorized upstream reads as what it is.

## [0.11.2] - 2026-09-07

### Security

- **An unset password was an open login.** With neither `PASSWORD` nor
  `PASSWORD_HASH` configured, `checkPassword` compared the form field with an
  empty buffer — which matches an empty field — so anyone who could reach the
  port approved a client and minted tokens for every server. The hub now starts
  with its login **disabled** in that case: a warning on the first log line,
  `503` with the reason on the sign-in page, and every login refused, so
  nothing can be approved. A `PASSWORD_HASH` that is not a bcrypt hash
  disables the login the same way instead of falling back to `PASSWORD`; the
  warning names the variable and its length, never the value. Refusing to
  *start* was considered and rejected: a health check or a directory crawler
  that runs the image without a password needs the process, not the login,
  and the security outcome is the same.
- **The private-address guard for an upstream's authorization server was off
  for every DNS-named upstream.** `privateAllowed()` asked `isPrivateAddress`
  about the upstream's *hostname*; that function answers "refuse" for anything
  that is not an address literal, and the caller read "refuse" as "the upstream
  is private, so its authorization server may be too". A public upstream whose
  metadata pointed the token or registration endpoint at `127.0.0.1` or
  `169.254.169.254` was followed there. The hostname is now resolved and the
  upstream counts as private only when every answer is; a resolution failure
  or a mixed answer keeps the guard on; and the endpoints must be https unless
  the upstream is private.
- **The native-fetch path of the upstream OAuth client read bodies without a
  ceiling.** Literal-IP and private upstreams bypass the pinned transport and
  its 256 KiB cap; `boundedResponse()` applies the same cap there, including to
  error bodies and decoded responses.
- **A forged `state` on `/upstream/callback` hung the request.** A signature of
  the right length in characters but not in bytes made `timingSafeEqual` throw
  `RangeError`, and the route's `void (async …)` swallowed the rejection, so
  the browser waited forever. `signatureMatches` checks the shape before
  comparing, `readSessionCookie` no longer throws on broken percent-encoding,
  and both routes are async handlers whose rejection Express answers.
- **PKCE is required of every client, confidential ones included.**
  oidc-provider's default asks for a `code_challenge` only from public
  clients; the discovery document and the standards page have said "S256
  required" since the first release. A secret proves who redeems a code, the
  challenge proves it was the one who asked for it.
- **The session cookie carries the `__Host-` prefix behind HTTPS**, as
  `docs/guide/security.md` has promised since it was written. The browser then
  refuses the cookie from any other origin, path or domain, so a session
  somebody obtained cannot be fixed into another browser from a sibling host.
  Behind plain http, where the prefix is not settable, the bare name stays.
- **Prototype names as identifiers no longer fault the authorization server.**
  Every map in `state.json` is keyed by something a caller chose, and
  `JSON.parse` handed them back with `Object.prototype` behind them:
  `state.clients['constructor']` was `Object` itself, a truthy record that is
  not a client, and `/authorize?client_id=constructor` answered
  `500 server_error` with a fault in the log. The maps have a null prototype
  now; an unknown name is `undefined` on every path.
- **A child's words are cleaned and bounded before they reach a tool result.**
  `list_servers` carried a child's `title` verbatim, `list_tools` and
  `get_tool_schema` its descriptions at any length, and every failure sentence
  quoted the child's error message as received — a bidi override reverses the
  line, a zero-width character hides text a model still reads, an ESC sequence
  lands in the terminal. `childText()` strips the same characters an
  elicitation prompt loses and cuts to the field's size; schemas and
  annotations stay verbatim by contract. The supervisor's `up (name version)`
  and failure lines, the client id in the activity warning and the upstream's
  error on the callback page go through `logSafe` for the same reason.
- **A URL-mode elicitation is forwarded only for an https page.** The client
  opens that page under the hub's own attribution line; `javascript:`, plain
  http, private-use schemes and credentials in the URL are dropped and counted.
- **A variable called `__proto__` in a sandbox secrets file vanished without a
  word**, and an elicitation keyed `__proto__` was swallowed: on an ordinary
  object the assignment replaces the prototype instead of adding a key. Both
  maps are null-prototype now.
- **Rotated upstream secrets and headers were never applied** to a running
  hub: the credential manager was keyed on a fingerprint that deliberately
  survives a secret rotation, so the old configuration stayed alive in memory
  until a restart. The manager is rebuilt when the configuration changes; the
  stored tokens survive, as they should.

### Fixed

- **The nightly end-to-end suite had not run since the move to vitest 5.**
  vitest 5 removed the `vitest/reporters` subpath; the budget reporter imported
  its `Reporter` type from there, so `typecheck:e2e` failed before a single
  test started, on every tier (#58). The type now comes from `vitest/node`.
- `SOCKET_MODE` is validated as three or four octal digits; `abc` used to reach
  `chmodSync` as `NaN` and end the proxy with a stack trace.
- A `CIMD_ALLOWED_ORIGINS` entry that does not look like an origin is described
  by its length in the startup error rather than printed — it sits a few lines
  from `PASSWORD_HASH` in every compose file.
- The subscription debounce window flushes early once it holds 1024 distinct
  events, instead of growing with the resource URIs a child announces.
- `/.well-known/mcp-hub-client/<id>.json` has a rate limit like every other
  unauthenticated route.
- Four source files carried raw NUL, ESC, VT and FF bytes in string and regex
  literals, which made git treat them as binary and hide every later change
  from review. They are `\uXXXX` escapes now, with the same runtime meaning.
- Both images no longer ship yarn and corepack, which nothing in them runs,
  and the hub image no longer copies `package-lock.json` into the runtime
  layer, which nothing reads once the install has happened.

### Changed

- oxlint's `suspicious` category is on; 95 findings resolved (mostly
  `Array#toSorted()` over copy-and-sort, helpers that captured nothing hoisted
  to module scope, and un-shadowed names). The MCP Transport callbacks are set
  through one `setTransportHandlers()` helper, and `_meta` / `_requestHandlers`
  are allowed as protocol-defined names. No runtime behaviour changed.
- The documentation says what the code does: the request pipeline parses the
  body before the per-client gate and has no per-IP limiter on MCP routes;
  `call_tool`'s deadline is absolute by default; `/revoke` revokes the
  presented access token; the login and consent pages live under
  `/interaction/<uid>/`; the reserved-name lists gained `jwks`, `interaction`,
  `session` and `userinfo`; there are ten runtime dependencies; an unusable
  upstream token is state `unauthorized`; the ten supervisor clocks in
  `src/timings.ts` are listed as environment variables; and the 100-entry
  ceiling on never-approved registrations is written down.

### CI

- **A dependency bump could break the end-to-end suite without any pull
  request noticing.** The E2E workflow ran on pull requests only for changes
  under `e2e/` and its configs, and `ci.yml` never type-checked that tree, so
  the vitest 5 bump was green and the nightly was the first to disagree. The
  test job now runs `typecheck:e2e` (seconds, once per matrix), and changes to
  `package.json` or `package-lock.json` trigger the E2E workflow on the pull
  request itself.
- The unit tests are type-checked too (`typecheck:test`, `tsconfig.test.json`);
  the twelve errors it surfaced were narrowing casts in tests.
- `dependency-review-action` (pinned, fails on high) checks what a pull request
  changes in the dependency tree; `npm audit` only sees the tree as it is.
- The release workflow checks that the CHANGELOG has a section for the tag
  *before* `npm publish`, not after it in the job that creates the GitHub
  release. The nightly image build passes the same daily apt epoch `ci.yml`
  does.
- The fast suite's client helpers list tools before every call, so the SDK's
  client-side `structuredContent` check runs on every success path.

## [0.11.1] - 2026-09-06

### Security

- **The published image shipped a vulnerable `libssh2`, and no amount of
  rescanning was going to change that.** `libssh2-1 1.10.0-3+b1` — pulled in as
  a dependency of `git`, which the image installs so servers can be fetched
  straight from a repository — is affected by CVE-2026-7598 and CVE-2026-58050,
  both HIGH, both fixed in `bookworm-security` as `1.10.0-3+deb12u1` before the
  scanner ever reported them. The fix could not reach the image because the apt
  layer was never rebuilt: the base digest is pinned and the apt command is a
  constant, so the layer cache answered every build with the packages installed
  the day it was first built. The image scanned green one afternoon and red
  three hours later from the same cached layer, and a workflow rerun reproduced
  the finding exactly.

  Both Dockerfiles now take an `APT_SECURITY_EPOCH` build argument that is
  interpolated into the apt command itself, and CI passes the current UTC date.
  The layer therefore expires once a day rather than never, while builds within
  a day stay cached. The argument has to appear *in* the command — BuildKit keys
  a `RUN` on its expanded command line, and an ARG that is merely declared
  invalidates nothing. In the hub image the npm replacement step moved above
  that boundary: it is the expensive one, it rots with its pins rather than with
  time, and it needs neither apt nor the system CA store.

  This is the second time the same cache has held back a Debian security fix
  (CVE-2026-56408 in `libexpat1` was the first), which is why the remedy is a
  mechanism rather than another rebuild.

### Changed

- The npm tarball no longer carries the `.js.map` source maps — 61 files and
  360 kB unpacked, against 540 kB of actual code. `sourceMap` stays on and the
  maps are still built: the integration tests and CI run `dist/index.js` out of
  a checkout, where `src/` sits right next to it and a stack trace resolves
  through them. In an installed package it cannot — the sources those maps point
  at are not part of it.

## [0.11.0] - 2026-09-03

### Added

- **The meta-tools answer in both channels.** Five of the six now declare an
  `outputSchema` and return the same object as `structuredContent` as well as
  the JSON text block they always returned. A client that wants to *use* the
  answer no longer has to parse a string and hope; one that wants to read it
  still gets the text, because the SDK does not synthesize a text block for an
  object-shaped value and dropping it would have left older clients with
  nothing.

  `list_servers` and `list_tools` therefore answer with `{"servers": […]}` and
  `{"tools": […]}` rather than a bare array. That is the breaking part of this
  change, and it is not cosmetic: the 2025 wire cannot carry a non-object
  `structuredContent`, so the SDK wraps one in `{"result": …}` — and an
  array-rooted answer would let a client tell from the payload which protocol
  revision it had been given. The hub's promise is that it cannot. There is a
  test comparing both eras field for field.

  `call_tool` is the one without a schema. It returns the child's own result,
  and a schema of the hub's would only be honest if the hub wrapped somebody
  else's payload — which would break the passthrough the era matrix pins across
  all four client/child combinations.

- **`get_tool_schema` hands on the child's `outputSchema`.** This is the gap the
  rest of the work uncovered. `call_tool` has always returned a child's
  `structuredContent` verbatim, but the schema to validate it against was
  dropped on the way out of `/hub`, so an aggregate client received structured
  data it had no way to check — while `hub-tools.md` claimed structured content
  "passes through". Half of it did.

  `list_tools` marks such a tool with `hasOutputSchema: true` rather than
  inlining the schema, so a large server's list stays a list. Both follow the
  rule `annotations` already followed: the child's own document, verbatim, and
  the key absent when it declared none.

- **`list_tools` and `get_tool_schema` carry a child's tool annotations
  through.** Over `/hub` a client never sees the child's own `tools/list`, so
  those two answers are the only place it can learn that one of two similarly
  named tools deletes and the other does not. They came back as name plus
  description, which left every tool looking identical at exactly the moment a
  model decides which to call. The proxy endpoint `/<name>/mcp` was already
  correct; there is a test for it now too, because "already correct" is a
  property that stops being true silently.

  Verbatim, not summarised into a marker of the hub's own. The specification
  says a client "MUST consider tool annotations to be untrusted unless they come
  from trusted servers", and the hub is in no position to vouch for a child it
  merely forwards to — a derived `kind` would have been the hub's claim about
  somebody else's server. A child that declared nothing arrives with no
  `annotations` key at all; an empty object would read as all four defaults,
  which is a claim it did not make.

- **The six meta-tools annotate themselves**, which they never did. The
  specification gives `destructiveHint` and `openWorldHint` a default of `true`,
  so silence declared `list_servers` a destructive tool in an open world.
  `call_tool` is the one where that really is the answer: whatever the named
  tool does, `call_tool` does.

- **The hub speaks both MCP revisions on every endpoint.** `2026-07-28` and
  `2025-11-25`, on `/hub`, on `/<name>/mcp` and over `--stdio`; the client
  picks during its opening exchange and cannot tell from the answers which one
  it got. Which traffic is carried on which revision is a
  [matrix](https://mcp-hub.ni-c.de/reference/standards#what-is-carried-per-revision)
  now, with a test behind every row, because this project has twice announced
  something it did not deliver.

  The 2025 path is untouched: it is served by the same transport that always
  served it, so a `GET` still opens a stream and a `DELETE` still answers 200
  rather than the 405 the modern handler's own fallback would give. claude.ai
  opens that stream on every reconnect.

- **Change notifications travel, on both sides.** A `2026-07-28` client opens a
  `subscriptions/listen` stream and names what it wants — tool, prompt and
  resource list changes, or specific resource URIs — and the hub delivers.
  Upstream it subscribes to each child the way that child understands:
  `subscriptions/listen` to a 2026 server, `resources/subscribe` to a 2025 one.
  So a server that has never heard of the newer mechanism still reaches a client
  that speaks nothing else, which is the common case in practice.
  [Details](https://mcp-hub.ni-c.de/guide/subscriptions).

  This is the second thing the 2026 revision made possible for a stateless
  gateway, and for the same reason as the first: the state is the open HTTP
  response rather than a session table, so a client reconnecting without closing
  anything leaves nothing behind. One handler per route now outlives the
  request, because it owns those streams — it holds the sockets currently open
  and no record of who opened them.

  The bookkeeping is a lease per stream rather than a reference count per URI.
  A count cannot tell "nobody wants this any more" from "the one leaving wanted
  it too", and gets it wrong in the direction that silently stops delivering to
  the client that stayed.

  A sleeping [on-demand](https://mcp-hub.ni-c.de/guide/on-demand) server watches
  nothing: subscribing does not wake it — the acknowledgment comes from the
  cached capabilities — and the subscription is re-established when something
  else does, followed by a re-read signal for everything that client was
  watching. What changed during the nap is not reported, only that there is
  reason to look. `subscriptions: "off"` withdraws one server's right to push.

- **An end-to-end suite that runs the hub the way it ships.** Three tiers: in
  this process, as `node dist/index.js`, and as the published image through
  `demo/compose.yml`. It is not part of `npm test`, which stays fast and stays
  the pull-request gate; this one runs nightly, on any pull request that touches
  it, and as a gate on release tags. [What it is
  for](https://github.com/ni-c/mcp-hub/blob/main/e2e/README.md).

  The tiers exist because a class of question cannot be asked from inside the
  process being tested. `src/index.ts`'s startup block — environment parsing,
  the listener, signal handlers — is entered only when the file is the program.
  `mcp-hub-admin` is a *separate program* sharing `/data` with a running hub,
  and a test that called the same `AuthStore` instance proves the hub can read
  its own memory; that mistake shipped once, as a revocation that reported
  success and did nothing. An `uncaughtException` in-process takes the test
  runner down rather than the hub. And uid 1000, a read-only root filesystem,
  the healthcheck and tini cannot be wrong in a bare process at all.

  The consumer is a scripted agent rather than a model. It discovers through the
  six meta-tools and then builds its arguments *from the schema the hub
  published*, which is the whole point: a schema damaged in transit — truncated,
  budget-clipped, missing a property it declares required — stops working there
  and nowhere else. A model handed a broken schema improvises around it, and
  improvisation is not an assertion.

  Alongside it: thirteen fixture servers that each misbehave in one specific way
  no off-the-shelf server does, a four-cell client-era × child-era matrix built
  on one catalogue registered twice so a difference can only be the hub's, raw
  `fetch` conformance checks that assert an HTTP status and a JSON-RPC code
  together, and a recorder for what real clients put on the wire.

- **`src/timings.ts`.** The supervisor's ping interval, wake timeout, idle
  sweep and backoff curve read the environment, the same way `mcp-limits.ts`
  already did for the call deadline. `IDLE_TIMEOUT_MS` is the sub-minute sibling
  of `IDLE_TIMEOUT_MINUTES`.

  Defaults are unchanged, so no deployment behaves differently. What changes is
  that the behaviour becomes observable: at the shipped numbers, watching a
  server fall asleep costs a minute and the five-minute backoff ceiling cannot
  be reached at all. Four minutes of a test suite spent asleep is four minutes
  somebody eventually deletes.

- **`describe_connection`, behind `MCP_DIAGNOSTICS`.** A seventh meta-tool that
  answers the one question a client cannot answer for itself: which protocol
  era this connection is on, whether this request carried an elicitation
  capability, and — for a named server — whether a question from it would
  actually reach the person at the far end.

  It exists because a server falling back to its two-call token looks identical
  to a server that simply did not ask. From inside the client both are silence,
  and only the hub knows which one it was. The first thing it reported in
  anger: a connector on the `2026-07-28` era that declares no `elicitation`
  capability at all — which the era, unlike the older one, would let it do.

  Off by default. Not for safety — it reports only what the caller's own request
  already carried, and nothing about any other client — but because every tool a
  client can see costs context in every conversation it has, and "six meta-tools
  instead of N×tools" is the argument for the aggregate. With the switch on,
  `/hub` and `--stdio` serve seven.

- **One log line when a question is dropped.** When the hub declines to carry a
  child's elicitation it now says so once per client, server and reason, instead
  of leaving the only trace inside a tool result that one caller sees. The
  decision itself moved into a single function that both the forwarding path and
  the new tool call, so the explanation cannot drift from the behaviour.

### Fixed

- **The meta-tools no longer advertise an empty schema where they mean
  "anything".** Five fields carry a document the hub does not own — a child's
  `annotations` on `list_tools` and `get_tool_schema`, the two schemas on
  `get_tool_schema`, and the `arguments` of `call_tool` — and zod writes that
  as `"additionalProperties": {}`. An empty schema is legal and means exactly
  what `true` means, but it is the spelling some MCP clients refuse or
  mishandle, which is the worst kind of bug to own: the tool works against the
  client you tested with and fails against the one you did not.

  Only the emitted JSON Schema changes. The runtime is still as permissive as
  it has to be, and deliberately so: those fields are validated against the zod
  schema, a child is free to put anything in them, and the SDK turns a refused
  answer into an error result. A test walks every schema the hub advertises and
  fails on any node that constrains nothing, so a future zod release cannot put
  the spelling back without saying so.

- **A non-object output schema now reaches a 2025 client with its value wrapped
  to match.** The per-server endpoint writes its own `tools/call` handler, and
  such a handler has to run the result through the wire codec itself. It did
  not. The schema half was already being rewritten to `{"result": …}` on the
  way out, so a child whose `outputSchema` describes an array handed a 2025
  client a bare array to validate against a schema saying "object" — correct
  data that looks broken. Both halves are projected now, and a fixture with an
  array-rooted schema pins it on every era pair.

  The e2e agent, which checks that a result carries everything its schema
  requires, was silently doing nothing on the `/hub` door for the same reason:
  the schema it read from `get_tool_schema` was always `undefined`. It bites
  there now, and it also asserts that the text block and `structuredContent`
  agree.

- **Three capabilities the hub announced but did not serve.** `listChanged` for
  tools, prompts and resources is now advertised only on the revision that
  carries it, and is true there; `resources.subscribe` likewise, having been
  stripped outright since 0.6.3. `logging` is no longer advertised at all —
  `logging/setLevel` never had a handler, so a client that believed it got a
  `-32601` at call time, and on `2026-07-28` the level is per-request `_meta`
  with no RPC left to implement.

  A 2025 client is now told none of the three. That is a visible change, and the
  honest one: it was never going to receive any of them.

- **A `subscriptions/listen` POST no longer occupies an in-flight slot.** It is
  a POST whose response stays open for the life of the subscription, so counted
  as work in progress it held one of `MCP_MAX_CONCURRENT_REQUESTS` (default
  four) the entire time — a handful of subscribed clients would have locked
  every tool call on the hub out with a 429 while nothing was running. It is the
  standing channel by another name and is charged to
  `MCP_MAX_CONCURRENT_STREAMS`, where the 2025 era's `GET` already went.

- **Elicitation travels end to end.** A child server that needs to ask the
  person at the far end something — `smtp-mcp` before it sends, `imap-mcp`
  before it expunges a mailbox — now reaches them through the hub instead of
  silently falling back to a weaker check. On `2026-07-28` a question is a
  *result*, not a push: the call ends, the person decides, the client retries
  with the answer. Nothing is held open, so the stateless transport is what
  makes this work rather than what prevented it.

  The hub adds what follows from the question crossing a trust boundary. It is
  attributed to the server that asked, after the text has been stripped of the
  bidirectional and zero-width characters that could visually undo that line.
  Embedded `sampling/createMessage` and `roots/list` requests are dropped and
  named in the log — relaying them would spend the caller's model budget and
  hand out its workspace layout on a child's say-so. The child's `_meta` is
  removed. The resumption state is signed and bound to the server, the tool,
  the OAuth client and the endpoint, so it cannot be pasted onto another call.

  The capability is mirrored per request from what the client itself declared,
  and never widened — so it is announced only for a call whose answer has
  somewhere to go. A `2025-11-25` client over HTTP is therefore not offered it
  at all, and the child takes its own fallback, which is the same rule this
  project already applies to `listChanged`.

  `"passthrough": "off"` on a server withdraws its right to put words in front
  of the user without switching it off; `MCP_ELICITATION=false` is the global
  brake. Four further `MCP_ELICITATION_*` variables bound rounds, lifetime,
  message size and payload size. See
  [Elicitation](https://mcp-hub.ni-c.de/guide/elicitation).

- **A question from a server that had gone to sleep was lost.** The hub decided
  whether a child could be asked by reading the protocol era off its client,
  and an on-demand child that is asleep has none — so the first tool call after
  an idle nap silently took the weaker path and the second one worked. The wake
  now happens before the decision.

### Changed

- **On MCP SDK 2.0.** The single `@modelcontextprotocol/sdk` package has been
  replaced by the split `@modelcontextprotocol/{core,client,server,node,express}`.
  Behaviour is unchanged by the migration itself: no wire format, endpoint or
  response differs, and deployments need do nothing. Speaking `2026-07-28` as
  well is a separate change, listed under Added above — it is what the
  migration was for.

  Notably **not** installed is `@modelcontextprotocol/server-legacy`, the frozen
  copy of v1's authorization-server helpers that npm marks deprecated on
  install. Replacing the hand-written OAuth server with `oidc-provider` first is
  what made that possible — this migration only had to touch the MCP wire layer.

  Two things the mechanical migration would have changed quietly, and did not:
  `tools/list` is still walked one page at a time, because v2's `listTools()`
  aggregates the whole pagination internally and would have bypassed the tool
  count and metadata budgets that bound what a hostile child can make the hub
  hold in memory; and a malformed line on a child's stdio is still reported,
  because v2's read buffer skips unparseable lines in silence.

- **The authorization server is now `oidc-provider` instead of ~900 lines of
  hand-written OAuth.** Every endpoint keeps its path, the login and consent
  pages are the same pages, and the discovery document advertises everything it
  advertised before — there is a test that compares it field by field against
  the old one and fails on anything that is not a written-down decision.

  **This is a clean cut, not a migration: every client re-registers and
  authorizes once more.** Tokens issued by the previous server are refused
  rather than honoured, because a credential nothing can revoke is worse than a
  reconnect. Registrations, approvals and API tokens in `state.json` are
  untouched; only the OAuth artifacts are new.

  Access tokens are **opaque** rather than JWTs. That is what makes
  `mcp-hub-admin clients revoke` take effect on the next call instead of when
  the token expires: oidc-provider never persists a JWT, so a JWT could not be
  withdrawn at all. Nothing that presents a token has to change.

  Several things got stricter on the way. Replaying a rotated refresh token now
  revokes the grant's access tokens as well. Client assertions may not be valid
  for longer than five minutes. Nothing an authorization server holds is written
  to `state.json` in a form anyone could present — the file used to keep hashes
  of refresh tokens, and now keeps hashes of everything. A `Host` header can no
  longer influence the URLs in the discovery document.

  Visible differences, none of which change what is allowed: redirects use
  `303` where they used `302`, `invalid_client` may be answered `401` rather
  than `400` (RFC 6749 §5.2 allows either), a rejected redirect URI is reported
  as `invalid_redirect_uri`, and the login page lives at `/interaction/<id>/`
  instead of being rendered by `/authorize` directly. The discovery document
  gained the OpenID fields oidc-provider always publishes; no ID token is ever
  issued.

- **Four more reserved server names: `jwks`, `interaction`, `session` and
  `userinfo`.** They are paths the authorization server answers on, and a server
  configured under one of them would shadow the login flow rather than merely be
  unreachable. A configuration using one of these names is now refused at
  startup with the same message as for `token` or `authorize`.

- **Both images now run on Node 24 ("Krypton"), the active LTS line, instead of
  Node 26.** Node 26 is Current until October, and a non-LTS build leaves
  `process.release.lts` unset — which is not cosmetic, because libraries branch
  on it. It is also what the CI matrix already tests against, so the container
  and the test runs no longer sat on different majors.

  Nothing else changes: npm is still replaced wholesale and its three vulnerable
  vendored packages still overwritten in place, verified against the built
  image.

### Security

Five findings from an internal review of the authorization surface, which is the
half that was rewritten onto oidc-provider in this cycle and had not been looked
at adversarially since.

- **`/token` bounds the body it reads.** It is the one provider path whose
  request stream the hub takes away from the library — `stripPhantomSecret` has
  to read it to strip a presented secret — and it read it without a ceiling.
  `/token` cannot ask who is calling before it reads, because the credentials
  are in the body, so an anonymous 300 MB request took the process from 157 MB
  resident to 1.4 GB, and the per-path budget still allows fifty of them per
  caller per window. The ceiling is oidc-provider's own 56 KiB, so nothing a
  legitimate client sends changes, and an oversized body now gets the same
  answer the library would have given it.

- **A public client's record no longer carries a secret.** RFC 7591 makes
  `client_secret_basic` the default when `token_endpoint_auth_method` is
  omitted — which is what Claude and ChatGPT both do — so the authorization
  server minted and persisted a real secret before `clientDefaults` rewrote the
  method to `none`. Two consequences, neither visible from outside:
  `state.json` gained a value someone could present, which is the one thing it
  is careful never to hold; and `stripPhantomSecret` gates on the stored client
  having no secret, so it stopped firing for exactly the clients it exists for.
  A connector that echoed the secret from its registration response got
  `401 invalid_client` — the failure quirk 2 was written to prevent. The
  response still carries a secret, because ChatGPT insists on one; only the
  record is cleaned.

- **A hundred wrong passwords no longer lock the operator out.** The global
  failure ceiling refused every address once it was reached, so an attacker
  could close the only administrative way in — from one host, in under a second,
  renewable every fifteen minutes — and the operator holding the correct
  password got `429` from an address that had never touched the form. The
  ceiling now refuses the callers that are guessing, and refuses them on their
  first failure rather than their tenth once the hub is under a distributed
  attempt, so the total number of guesses still collapses. What it no longer
  does is let them spend somebody else's budget.

- **Every per-caller budget counts an IPv6 /64, not an address.** A /64 is the
  smallest block one subscriber is handed, and a /56 or /48 is what a
  residential line usually gets, so a limiter keyed on the full address counted
  one host as billions of callers: twenty-five registrations from twenty-five
  addresses in one network spent twenty-five budgets of twenty. IPv4 keeps its
  own address, and an IPv4-mapped form is folded back onto it so the same caller
  is not counted twice for arriving over a dual-stack listener. Log lines are
  unchanged — fail2ban still gets the host that actually connected.

- **A `TRUSTED_PROXIES` list that never matches is now said out loud.** It is
  compared against the address the connection came from, and the easiest way to
  get it wrong is the least visible: a proxy configured as
  `proxy_pass http://localhost:…` on a dual-stack host arrives over `::1`,
  which `127.0.0.1` does not cover. Every forwarded header is then ignored and
  per-caller limiting collapses into one global counter — the exact failure the
  startup warning covers for an *unset* list, with nothing said when the list is
  merely wrong. The hub now says so once, when a forwarded header arrives from
  an address it does not trust.

Unchanged, and confirmed by the same review: the docker policy proxy refused
every one of thirty-three attempts to reach the daemon past it — privileged
containers, host mounts, `Mounts` instead of `Binds`, foreign images, prototype
pollution in the create body, duplicate query parameters, encoded traversal in a
container name, `exec`, `build`, `networks/create`; and the metadata-document
fetcher refused literal private addresses, IPv4-mapped ones and public names
that resolve inward.

## [0.10.0] - 2026-08-27

### Added

- `allowTools` and `denyTools` on any server in `mcp.json` decide which of its
  tools the hub exposes. Each entry is an exact tool name or a prefix with a
  single trailing `*`; the allow list decides what is in and the deny list is
  subtracted from it. They apply to every kind of server — stdio, remote, docker
  and socket — because an upstream you do not control is the strongest case for
  filtering one. Nothing changes for a server that sets neither.

  **It is a boundary, not a tidy-up.** A filtered tool is absent from
  `tools/list` on the server's own path and from `list_tools` on `/hub`, and a
  client that calls it anyway is refused on both routes — before the server is
  woken, so a forbidden name cannot cost a container start. The refusal is the
  same "unknown tool" a server gives for a name it never had: `/hub` tokens go
  to third-party connectors, and enumerating what was hidden would be a
  disclosure in itself.

  Unlike ni-c's own MCP servers, an entry that matches no tool is not a config
  error — the hub only learns an upstream's tools once it has connected. The
  supervisor logs it at the moment it filters, and `/health` carries `exposed`,
  `hidden` and `unmatched` per filtered server. The latter two only once the
  server has really listed its tools: a snapshot restored from the tool cache is
  already filtered, so `/health` omits them rather than reporting a zero it did
  not earn.

  Filters tools only: resources, resource templates and prompts on a per-server
  path are untouched. It also does not shrink what the hub accepts — the size
  limits on a `tools/list` answer are measured against the raw upstream, so a
  server that blows them still fails as a whole.

- **Client ID Metadata Documents (CIMD), the registration mechanism the MCP
  specification now prefers.** A client may use an HTTPS URL as its `client_id`
  and host its own metadata there; the hub fetches that document, checks that it
  vouches for itself and takes the client's name and redirect URIs from it.
  Nothing is registered and nothing is stored, so a client that reinstalls or
  moves to another machine is still recognised as the same client, and the
  approval you gave it still holds. Dynamic registration remains available and
  advertised beside it, so nothing that works today stops working: a
  spec-compliant client picks CIMD on its own, everything else falls back.
  Closes [#18](https://github.com/ni-c/mcp-hub/issues/18).

- **`private_key_jwt` client authentication.** A CIMD client cannot hold a
  shared secret, so a confidential one proves itself with a JWT signed by a key
  it publishes in its own document (`jwks` or `jwks_uri`). This is the path
  ChatGPT's connectors take; without it they were refused with `invalid_client`.
  The assertion must name the client as both `iss` and `sub`, target the token
  endpoint or the issuer, carry a `jti` that is accepted exactly once, and
  expire within five minutes.

- **`CLIENT_REGISTRATION`** names the mechanisms a client may use to obtain a
  `client_id` — `cimd`, `dcr`, or both, which is the default. Dropping `dcr`
  removes `registration_endpoint` from the discovery document and makes
  `/register` answer `404`, which is how you retire dynamic registration once
  every client you use supports CIMD. `CIMD_ALLOWED_ORIGINS` restricts which
  origins may serve a metadata document (only origins can be pinned — ChatGPT's
  per-connector document path is random), and `CIMD_ALLOW_PRIVATE_ADDRESSES`
  relaxes the SSRF guard for local development only.

- **The authorization page names what cannot be forged.** For a
  metadata-document client it shows the document URL under *Identified by*: the
  name in that document is self-declared, the origin serving it is not. When
  every redirect URI is a loopback address the page says so outright, because a
  code sent to `http://127.0.0.1:…` could be collected by any program on that
  machine.

- **The hub can authenticate itself to upstream MCP servers with OAuth.** A
  remote server may carry an `oauth` block instead of a static `Authorization`
  header, and the hub then obtains and refreshes the token itself — no
  `mcp-remote` bridge, no token cache to babysit. It identifies itself with
  credentials the upstream issued (`mode: "static"`, with an optional
  `clientSecret` from `${VAR}`), by registering dynamically (`"dcr"`, RFC 7591)
  or with its own client metadata document (`"cimd"`), and uses either the
  `client_credentials` grant, which needs no attention at all, or
  `authorization_code`, which needs one browser visit started with
  `mcp-hub-admin upstream login <server>`. The CLI prints a URL, the upstream
  redirects back to the hub, and the server connects. `upstream list`, `status`,
  `register`, `refresh` and `logout` cover the rest; `logout` also revokes the
  token (RFC 7009) and deletes a dynamic registration (RFC 7592) at the upstream.
  Replaces the `mcp-remote` workaround the configuration guide used to recommend.

- **`mcp-hub-admin clients add`** issues a `client_id` and secret by hand, for a
  client that supports neither dynamic registration nor a metadata document —
  the one case that previously had no answer but an API token. Creating it
  counts as approving it for the redirect URI you named, and it is exempt from
  the lifecycle rules: nothing removes it but `clients delete`.

- **Outbound `private_key_jwt`.** An upstream can be told
  `"clientAuth": "private_key_jwt"` and the hub signs an RFC 7523 assertion
  instead of presenting a shared secret. The signing key lives at
  `<DATA_PATH>/upstream-key.pem` and is deliberately not the key that signs the
  hub's own access tokens; its public half travels with the client metadata
  document or the registration request, which is how the upstream verifies it.

- **A client metadata document per upstream.** The hub previously published one
  document built from the first server using `mode: "cimd"`, so a second such
  server was registered with the first one's scopes. Each now has its own at
  `/.well-known/mcp-hub-client/<id>.json`, where the identifier is derived from
  the server name rather than being it — the URL is public, the names are not.

- **A remote server whose authorization is missing or refused enters a new
  `unauthorized` state** instead of restarting every five minutes for ever. It
  is reported in `/health` and `list_servers`, and the log names the command to
  run. A completed login brings it up again without a restart of the hub.

- **A registration lifecycle for dynamic clients.** Anyone may register, so
  registrations no longer stay forever: one that is never approved is dropped
  after `DCR_PENDING_TTL_HOURS` (24), an approved one nobody has used after
  `DCR_INACTIVE_DAYS` (90) along with its approval and refresh tokens, and the
  store holds at most `DCR_MAX_CLIENTS` (500). Reaching the ceiling evicts the
  oldest never-approved registrations; when every one of them has been approved
  the newcomer is refused instead, so registering repeatedly cannot push a
  working connector out. Opening the authorization page counts as use, so a slow
  login is not cut short. The sweep runs at startup and every fifteen minutes,
  and an existing state file is given a fresh clock rather than being read as
  idle since the day each client registered. Client ID Metadata Document clients
  are unaffected — they are never stored.

- **Clients can manage their own registration (RFC 7592).** The registration
  response now carries `registration_access_token` and
  `registration_client_uri`, and `GET`, `PUT` and `DELETE` on
  `/register/<client_id>` let a client read, change or remove what it
  registered. Only a hash of the token is stored, so it is shown exactly once.
  `DELETE` takes the approval and every refresh token with it. Changing the
  redirect URIs through `PUT` withdraws the approval — consent was given for a
  destination and does not transfer to a new one — while changing a name or a
  logo leaves it in place. A wrong token and an unknown `client_id` get the same
  answer, so the endpoint cannot be used to enumerate registrations. None of
  this comes from the SDK, whose registration router accepts `POST` and nothing
  else.

- `mcp-hub-admin clients delete <client-id>` removes a registration outright,
  where `clients revoke` withdraws access but keeps it, and
  `mcp-hub-admin clients prune [--dry-run]` applies the lifecycle rules on
  demand instead of waiting for the next sweep.

- `mcp-hub-admin clients list` now also lists clients that were approved
  without ever being registered, and says which mechanism each one came in
  through. A metadata-document client leaves no registration behind, so its
  approval is the whole record; `clients revoke` works on it either way.

- **A `demo/` directory you can run without owning anything.**
  `docker compose up -d` brings up a hub with three fake MCP servers —
  weather, tickets and a small index of these docs — and
  [the page that goes with it](https://mcp-hub.ni-c.de/guide/demo) shows how to
  point the MCP Inspector or MCPJam at it. The servers answer from tables
  compiled into them: no network, no filesystem, no stored state, so the same
  call gives the same answer and nothing a visitor does outlasts the request.
  `demo/token.sh` mints the API tokens. It exists because the first question
  about a gateway is what it looks like from the client side, and until now the
  only way to find out was to deploy one.

### Changed

- The README now carries the same eight badges, in the same order, as every other
  MCP server in this family, all of them reading from npm rather than hard-coded;
  the opening follows one shape; and the standalone "Full documentation" line is
  gone, because the docs badge three lines above it points at the same page.

- The authorization-server metadata advertises
  `client_id_metadata_document_supported`, and `private_key_jwt` alongside
  `client_secret_post` and `none` in `token_endpoint_auth_methods_supported`.
  The enriched document is served at the root path, the RFC 8414 path-inserted
  form and the OpenID Connect discovery alias alike.

### Security

- Metadata documents are fetched from a URL an unauthenticated caller chose, so
  the request is treated as hostile: `https` only, redirects never followed,
  private, loopback, link-local and CGNAT addresses refused after DNS
  resolution, a 5 kB cap enforced while reading, a 5-second timeout and a JSON
  content type required. Documents carrying a `client_secret` or declaring a
  symmetric authentication method are refused outright. Concurrent lookups of
  one URL collapse into a single request, rejections are remembered for 30
  seconds and the cache is bounded, so a `client_id` cannot be used to point the
  hub at a third party. Every rejection answers a bare `invalid_client`; the
  reason goes to the log only, so the admission policy cannot be mapped by
  probing.

- **A client declaring `private_key_jwt` must present an assertion.** Client
  authentication is driven by the stored record, and a metadata-document client
  never has a `client_secret` — so a token request that simply omitted
  `client_assertion` was treated as a public client and accepted on its
  `client_id` alone. A leaked refresh token or authorization code was therefore
  redeemable without the private key that exists to prevent exactly that. The
  assertion is now required whenever the document declares it.

- **The connection is pinned to the address that was checked.** The SSRF guard
  resolved the hostname and then handed the name to `fetch`, which resolved it
  again; a zone answering differently the second time could move the request
  onto an internal address or a cloud metadata endpoint. The vetted address is
  now what the socket connects to, with the certificate still validated against
  the hostname. The IPv6 forms that carry an IPv4 address (NAT64 `64:ff9b::/96`,
  6to4 `2002::/16`) and several reserved IPv4 ranges are refused as well.

- **The `jwks_uri` fetch is capped at 64 kB.** It inherited the redirect,
  timeout and address guards but not the size limit, and the JWKS is parsed
  whole — an unauthenticated token request naming a document with a hostile
  `jwks_uri` could push an unbounded body into the heap and take the hub, and
  every MCP server it supervises, down with it. The cache of remote key sets is
  now bounded too; entries were created before the signature was checked.

- **Untrusted values can no longer forge a log record.** A `client_id` may
  contain newlines — the URL parser strips them, so the value passed every
  structural check while the raw string reached the log, where each line is
  given a valid timestamp. A forged `mcp-hub: authentication failure from …`
  line matches the fail2ban filter this project ships, which made it possible
  to have any address banned by sending unauthenticated requests. Client-chosen
  values are escaped and capped at the point they enter a log line.

- **Redirect URIs are held to one rule for both registration mechanisms.**
  Dynamic registration accepted anything outside the SDK's three-scheme
  denylist, including a plaintext `http://` callback on a remote host, which
  delivers the authorization code in the clear. Registration now requires
  `https`, a loopback address, or an application-specific scheme for native
  clients, and answers `400 invalid_client_metadata` otherwise.

- Self-declared client names are reduced to a single short line before they are
  stored or shown. They were escaped but unbounded, so a name of several hundred
  characters could push the redirect target and the loopback warning off the
  consent page.

- `/health` is authenticated and bound to the `hub` resource; only `/livez` is
  public. A stale comment claimed the opposite, which would have justified
  exposing the deployment topology.

- Revocation markers are dropped once they are older than the longest-lived
  refresh token they could reject. They were the one part of the state file
  that only ever grew.

## [0.9.2] - 2026-08-24

### Fixed

- **A client locked itself out of the hub after four connected sessions.**
  Streamable HTTP uses a `GET` to open the server-to-client SSE channel, and
  that stream stays open for the whole session. The per-client gate counted it
  as an in-flight request, so every connected session permanently held one of
  the `MCP_MAX_CONCURRENT_REQUESTS` slots (default 4) — the fifth session got
  `429 Too many concurrent MCP requests` on `initialize` while the hub was
  otherwise idle, and stayed locked out until the older sessions ended. Since
  sessions of the same editor or CLI share one OAuth client, running a handful
  of them was enough. Listening streams now have their own budget.

### Added

- `MCP_MAX_CONCURRENT_STREAMS` (default 32) bounds the SSE listening streams
  one OAuth client may hold open, so the stream budget stays limited without
  competing with actual request work.

### Security

- The image overwrites npm's vendored `tar` with 7.5.22, alongside the
  `brace-expansion` and `ip-address` replacements it already carried. npm 12.0.2
  still pins 7.5.19, which CVE-2026-73566 (denial of service via a crafted long
  path) applies to.

## [0.9.1] - 2026-08-20

### Fixed

- **`npx @ni-c/mcp-hub` did nothing.** npm links a `bin` entry as
  `node_modules/.bin/<name>` — a symlink whose basename is the command, not the
  file — and the entry point recognised itself by comparing that basename with
  its own file name. Started through the symlink it therefore never ran: the
  process exited 0 without a listener, a child or a single log line, in HTTP as
  well as in stdio mode. Only `node dist/index.js` (what the container does)
  ever worked. Entry-point detection now compares real paths, and a test starts
  the hub through a `.bin`-style symlink.

## [0.9.0] - 2026-08-20

### Added

- **On-demand servers.** Stdio and docker servers now start when they are used
  and go to sleep after `IDLE_TIMEOUT_MINUTES` (default 60) without a forwarded
  request — on a small host, a dozen configured servers cost only the memory of
  the ones actually in use. While a server sleeps, `initialize` and
  `tools/list` are answered from a persistent snapshot
  (`TOOL_CACHE_PATH`, default `/data/tool-cache.json`), so a client
  enumerating its connectors wakes nothing; the first real tool call wakes the
  server and blocks until it is up (120 s budget). `/hub`'s `list_tools` and
  `get_tool_schema` answer from the snapshot and pre-warm the server in the
  background. Per-server control: `"keepAlive": true` keeps a server always
  running (the previous behaviour), `"idleMinutes"` overrides the global
  timeout; `IDLE_TIMEOUT_MINUTES=0` disables the feature entirely. New `/hub`
  meta-tools `wake_server` and `sleep_server` steer the lifecycle manually. An
  on-demand server that crashes five restarts in a row without being used is
  parked as `sleeping` (error kept visible) instead of restarting forever.
  `/health` treats `sleeping` as healthy. The docker-proxy and its policy are
  unchanged — `DOCKER_POLICY_VERSION` stays at 1.
- **`hub: false` servers are lifecycle-managed through `/hub`.** `list_servers`
  now includes them with a `hidden` marker and `wake_server`/`sleep_server`
  accept them — hiding a server's tools no longer means its lifecycle can only
  be reached by the idle sweep. Tool access (`list_tools`, `get_tool_schema`,
  `call_tool`) still refuses hidden servers, now pointing at the server's own
  endpoint instead of pretending it does not exist.
- **Single-file config mounts log a startup warning.** A
  `-v ./mcp.json:/config/mcp.json` bind mount silently loses every editor save
  that goes through a rename (new inode), killing hot reload. The hub and the
  docker-proxy now detect that setup via `/proc/self/mountinfo` and say so at
  startup.
- **stdio mode.** `mcp-hub --stdio` (or the `mcp-hub-stdio` binary) serves the
  `/hub` aggregate — the same six meta-tools, the same `mcp.json`, the same
  supervision, on-demand lifecycle and hot reload — on stdin/stdout, for
  clients that can only spawn a local process. No listener, no OAuth, no
  `EXTERNAL_URL`; the trust boundary is the local user account. `CONFIG_PATH`
  defaults to `mcp.json` in the working directory, the tool cache to
  `.mcp-hub/tool-cache.json` beside it, and a missing config starts an empty
  hub instead of failing, because a client-spawned process has nowhere to show
  a startup error. `console.log`/`console.info` are moved to stderr for the
  life of the process: stdout carries the protocol. The MCP Registry entry
  follows: the npm package is now listed as a **stdio** package
  (`npx @ni-c/mcp-hub --stdio`), so the hub can be installed straight from the
  registry. The OCI package stays `streamable-http` — that is the container
  deployment.

### Changed

- **Examples and docs mount the config directory, not the file.** The
  recommended layout is `./config/mcp.json` mounted as `./config:/config:ro` in
  both the hub and the docker-proxy — rename-style editor saves then hot-reload
  correctly. `CONFIG_PATH` and its default `/config/mcp.json` are unchanged, so
  existing single-file deployments keep working (with the warning above).

### Fixed

- The release workflow now has a concurrency group and skips an npm publish,
  MCP Registry publish or GitHub release that already exists. A tag push
  delivered twice used to start two releases, and the loser died on npm's 403
  for an already-published version — a permanently red check on a commit that
  is also main's HEAD. Every publishing step is now idempotent, so a re-run can
  finish the half that is missing; the manual `mcp-registry` workflow carries
  the same guard.

## [0.8.0] - 2026-08-18

### Added

- **Secrets hot-reload.** The docker-proxy now watches the sandbox secrets
  directory: when the content of a referenced `<set>.env` changes, it stops the
  affected sandbox container (after the same daemon-side ownership check as
  every other container action), and the hub's supervisor recreates it — the
  replacement create reads the file fresh. Rotating a token is now an edit, not
  a hub restart. Content is compared by parsed entries, so a `touch` or a
  comment-only edit triggers nothing; a broken edit (permissions, symlink,
  parse error, a key colliding with the entry's `env`) is logged and ignored so
  it cannot crash-loop a running server. Opt out with
  `SANDBOX_SECRETS_WATCH=false`. The hub is unchanged and
  `DOCKER_POLICY_VERSION` stays at 1 — 0.7.0 hubs interoperate.

## [0.7.0] - 2026-08-18

### Added

- **Sandboxed servers.** An MCP server that only speaks stdio can now run in its
  own container without an HTTP listener, a bearer token or a bridge process in
  its image. Two new kinds carry the protocol on a plain byte stream, using the
  stdio framing the specification asks custom transports to reuse:
  - `type: "docker"` — the hub creates the container over the Docker API,
    attaches to its stdin/stdout and speaks MCP across the container boundary.
    The sandbox is described in `mcp.json`: image, mounts, ports, network,
    memory, pids, tmpfs, user. Capabilities are always dropped,
    `no-new-privileges` is always set, there is never a restart policy, and the
    default network is `none`.
  - `type: "unix"` / `type: "tcp"` — the hub connects to a socket a container
    you started is listening on. Costs the hub no privileges at all, and a Unix
    socket in a shared volume reaches a sandbox running with `network_mode: none`
    — which no HTTP upstream can do, because HTTP needs an interface.

  Supervision is unchanged for both: ping, backoff restart, hot reload, `/hub`,
  `/health`. A sandbox's stderr is prefixed and passed through exactly like a
  stdio child's.

- **`mcp-hub-docker-proxy`** (`ghcr.io/ni-c/mcp-hub-docker-proxy`, published
  from the same pipeline under the same tags). The hub is exposed to the
  internet and the Docker API is root-equivalent, so the hub never gets the
  daemon socket: this second, much smaller image holds it and enforces a policy
  read from the same `mcp.json`. It allows only containers named
  `mcp-sandbox-<server>` for a configured `type: "docker"` entry, compares the
  whole create request against one rebuilt by the same function the hub used to
  build it — so the policy cannot drift from the code that sends the request —
  and refuses `Privileged`, `CapAdd`, `Devices`, `Mounts`, host namespaces and
  binds under `/`, `/proc`, `/sys`, `/dev`, `/etc`, `/boot`, `/root`, `/run`,
  `/var/run` and `/var/lib/docker` regardless of what the config says. Nothing
  is forwarded verbatim: every allowed request is rebuilt from the decision, so
  a duplicate query parameter or an extra JSON key has nothing to ride on.

- **`secretsFrom`** keeps a sandbox's credentials out of the hub entirely. The
  config names an env file the *proxy* holds; the proxy appends those variables
  after it has validated the create request. They never enter the process whose
  stdio children can read `/proc/1/environ`.

- `/health` now reports each server's `kind`, and for a sandbox the `image` and
  `container` it runs as.

- Sandbox containers are taken out of any Compose project their image carried.
  An image built with `docker compose build` is stamped with that project, a
  container inherits its image's labels, and `docker compose down` in the
  directory the image was built in would then collect a container the hub owns
  and is holding the stdio of.

- **`cpus`** for `type: "docker"` entries. Fractional values are accepted and
  become Docker's `NanoCpus`.

- `MCP_CALL_TIMEOUT_MS` and `MCP_RESET_TIMEOUT_ON_PROGRESS` for deployments
  whose tools genuinely run longer than the new absolute deadline below. An
  unusable value logs and keeps the default instead of ending the process:
  unlike the other limits these are read by the request path, not at startup.

### Changed

- **Node 22 or newer is required** (`engines` was `>=20`); CI runs 22 and 24 and
  the images are built on Node 24. Node 20 left maintenance in April 2026.
- **`DOCKER_HOST` is required for `type: "docker"` entries and must point at the
  policy proxy.** It has no default any more, and a value resolving to
  `/var/run/docker.sock` is refused outright: the hub faces the internet and the
  daemon API is root-equivalent, so falling back to it was the one mistake the
  documentation could not prevent. Hub and proxy also complete a versioned
  handshake before the first container operation, which fails closed against an
  unreachable daemon, a foreign socket or a proxy speaking a different policy.
- **Sandboxes now have resource limits by default**: `memory` `512m`, `pidsLimit`
  `256`, `cpus` `1`. Previously an entry without those fields ran unbounded. An
  existing sandbox that needs more must say so in `mcp.json`.
- **Tool calls have an absolute five-minute deadline.** Progress notifications no
  longer extend it, because a child emitting one every few seconds could hold a
  request — and one of the client's concurrency slots — open indefinitely. Raise
  `MCP_CALL_TIMEOUT_MS`, or set `MCP_RESET_TIMEOUT_ON_PROGRESS=true` to restore
  the old behaviour, and raise `HTTP_REQUEST_TIMEOUT_MS` and the reverse proxy
  with it.
- For `type: "docker"` entries only `env` values may use `${VAR}`. The image,
  mounts, ports, network, user and command must be literal: the proxy validates
  those fields against the config and deliberately holds none of the hub's
  secrets, so a variable there would be a field it could not check.
- A `type: "docker"` image given as a mutable tag logs a warning at startup and
  on every config reload. Digests are strongly recommended; tags stay supported.
- Base images are pinned to `node:24-bookworm-slim` by digest.

### Fixed

- The login and consent pages name the client's redirect origin in their
  `form-action`, so signing in actually completes. Browsers apply the directive
  to every hop of a form submission, and the last hop is the redirect that
  carries the authorization code back to the client — with a bare `'self'`
  Chrome and Firefox blocked it silently, leaving the window sitting on the
  password prompt with nothing happening on click or Enter. The origin comes
  from the redirect_uri the SDK has already matched against the client's
  registration, so the widening is per-request and never wider than the flow.

### Security

- The proxy verifies container ownership with the daemon before every start,
  stop, wait, attach and remove: both the `io.mcp-hub.owner` and the
  `io.mcp-hub.server` label must match exactly. The name pattern alone said
  nothing about who created a container that happened to be called
  `mcp-sandbox-<server>`.
- Secret files are validated when the proxy starts and on every config reload,
  not first when a container is created — an operator finds out about a
  world-readable credential immediately instead of at the next restart. They
  must be regular non-symlink files of at most 64 KiB, mode 640 or stricter,
  with at most 100 unique variables and no NUL bytes or duplicate keys. A reload
  that references an invalid set keeps the previous policy.
- Responses from a child server are bounded: 8 MiB per forwarded result, and
  tool discovery stops at 100 pages, 10,000 tools, 16 MiB of metadata or a
  repeated pagination cursor. A server that answers `tools/list` forever can no
  longer exhaust the hub's memory.
- A Docker attach frame with an impossible length ends the stream instead of
  being skipped, so a desynchronised sandbox is restarted through the normal
  supervisor backoff rather than left attached and mute.
- `state.json` mutations are serialized with a cross-process lock (0.6.2 reduced
  the window; it did not close it). The lock is broken only when its owner is
  demonstrably gone — a dead pid, or, when the owner cannot be identified at
  all, an age of more than 30 seconds. A state file deleted underneath a running
  hub is rewritten rather than turned into a permanent failure to mutate.
- Release tags must match `package.json` and point at a commit reachable from
  `main` before anything is published; the MCP registry publisher is pinned by
  version and SHA-256 instead of being taken from `latest`; a Trivy secret scan
  gates every push; the docs deploy runs in a separate job so only it holds
  write permission; and Dependabot auto-merge is limited to patch updates of
  direct development dependencies.

## [0.6.4] - 2026-08-18

### Fixed

- The architecture diagram no longer depends on the reader's operating system.
  It carried a `prefers-color-scheme` block, which resolves against the OS rather
  than the theme toggle of GitHub or npm — so dark-mode readers on a light OS got
  the light artwork on a dark page. The README now uses `<picture>`, which is
  resolved against the page, and the `<img>` that npm falls back to brings its own
  card instead of a media query.

### Changed

- The diagram is generated from a single source, `docs/assets/architecture.source.svg`,
  by `npm run assets`. The four rendered copies had already drifted apart; CI now
  fails if one of them is edited by hand.
- `docs/public/og.png` is generated at exactly 1280x640, GitHub's recommended size
  for a social preview, instead of being drawn by hand.

## [0.6.3] - 2026-08-17

### Fixed

- The per-server proxy no longer advertises resource subscriptions it cannot
  serve. It passed the child's capabilities through unchanged, so a server that
  supports `resources/subscribe` made the hub claim it too — while the proxy
  registers no handler for it, and the call failed with `-32601`. Only the
  `subscribe` flag is dropped: listing, templates and reading are unaffected.

### Changed

- Known gaps: the entry claiming `RESOURCE_BOUND_TOKENS` still defaults to
  `false` is gone. Resource binding has been the default since 0.5.0, and every
  other document already said so — this was the one place still describing the
  old behaviour and promising a flip that had already happened.
- Known gaps now state that `listChanged` is announced but never sent. Passing
  it on is deliberate: delivering server-initiated messages needs the per-client
  session state the stateless transport exists to avoid, and a client waiting
  for a notification that never comes is no worse off than one that was never
  told.

## [0.6.2] - 2026-08-17

### Fixed

- Admin CLI changes now reach a running hub. `state.json` has always had a
  second writer — every `mcp-hub-admin` invocation is its own process on the
  same volume — but each `AuthStore` trusted the copy it read at startup and
  `persist()` rewrote the whole file. A token minted by the CLI was therefore
  refused by the hub as "Access token has been revoked" until the container was
  restarted; worse, a token or client the CLI revoked stayed valid, and the
  hub's next write put its stale snapshot back and resurrected it. Since
  `persist()` runs on every refresh-token rotation, that happened within
  minutes. Reads now re-read the file when it changed underneath them (inode,
  mtime and size), and every mutation is a read-modify-write.
- `checkAlive()` no longer leaks an unhandled rejection when a ping fails
  because the connection went away. `onExit()` had already cleared the client
  by the time the catch block read `this.client.close()`, which throws
  synchronously and so slipped past the attached `.catch()`. Nothing was
  actually broken — the restart was already scheduled — but the resulting
  TypeError landed in `LOG_FILE` with a misleading stack and buried real
  failures.

### Security

- Revocation is now effective against a running hub, which is what the README
  and the security guide already promised. Both documents had described
  `tokens revoke` as taking effect immediately while it silently did nothing
  unless the container was stopped first.
- `state.json` is written through a per-writer temporary file instead of a
  fixed `state.json.tmp`, so two processes can no longer write into the same
  temporary. With an atomic rename a reader can never observe a partial file;
  the residual risk of concurrent writers is a lost update, not corruption.
  Documented in SECURITY.md.
- A reload that cannot be parsed keeps the state already in memory instead of
  quarantining the file and starting fresh the way the constructor does.
  Rotating `cookieSecret` under a running hub would log out every session.

### Changed

- Coverage gate: `@vitest/coverage-v8` pinned to the exact vitest version,
  thresholds set just below the current measurement, and CI keeps the report as
  an artifact. The repository had no coverage tooling before.
- The admin-CLI recipes in the README and the deployment guide no longer tell
  you to stop the container first.
- `jose` 6.2.8 -> 6.2.9.

## [0.6.1] - 2026-08-14

### Fixed

- `/health` runs through the same per-client request gate as the MCP routes.
  It had bearer auth and the resource check but no rate limit, so a token
  holder could hammer it without bound (CodeQL `js/missing-rate-limiting`).

### Changed

- README, package descriptions and documentation no longer present Claude Web
  as the only client: the hub serves ChatGPT connectors, Claude, Mistral
  Le Chat, Cursor, LibreChat and any other Streamable-HTTP MCP client, plus
  API-token access for the OpenAI, xAI and Gemini APIs. Wording only.
- README and documentation state the lightweight goal explicitly — one Node
  process, no database, stateless transport, multi-arch images, comfortable on
  a single-board computer like a Raspberry Pi — and the README's ASCII
  architecture sketch is replaced by the reworked SVG diagram (served from the
  docs site, following the OS colour scheme).

## [0.6.0] - 2026-08-14

### Added

- **API tokens** for clients that cannot do OAuth — the OpenAI Responses API,
  the xAI API, Gemini's `mcp_server` tool and plain-header clients.
  `mcp-hub-admin tokens create --resource <name|hub> --days <n>` mints a
  long-lived, resource-bound token (printed once, never stored); `tokens list`
  and `tokens revoke` manage the records, and revocation refuses the token
  immediately even though its signature is still valid.
- `DEFAULT_RESOURCE`: optionally bind tokens to one chosen resource when an
  OAuth client sends no RFC 8707 `resource` parameter at all (older Codex
  logins, Google ADK, Gemini Enterprise) instead of refusing with
  `invalid_target`. Tokens stay bound either way — never global.
- OIDC discovery alias: `/.well-known/openid-configuration` (plus the
  path-inserted form) serves the RFC 8414 document for clients that probe the
  OIDC path, as the MCP spec expects both to work.
- Documentation: a [client compatibility](https://mcp-hub.ni-c.de/guide/client-compatibility)
  page covering OAuth clients, API clients and their per-client quirks.

### Changed

- Registration plays along with ChatGPT's connector behaviour: public clients
  (`token_endpoint_auth_method: none`) receive a `client_secret` in the
  registration response — ChatGPT refuses its own registration without one —
  but the secret is not stored, so correct public clients are unaffected; and
  client secrets no longer expire (ChatGPT registers once per connector and
  never re-registers, so the SDK's 30-day default would brick the connector).

## [0.5.1] - 2026-08-14

### Added

- Listed in the official [MCP Registry](https://registry.modelcontextprotocol.io)
  as `io.github.ni-c/mcp-hub`, with both install paths — the npm package and the
  GHCR image — described as what they are: a Streamable-HTTP server on `/hub`,
  not a stdio process. The ownership proofs (`mcpName` in `package.json`, the
  `io.modelcontextprotocol.server.name` image label) ship with this release,
  and the release workflow now publishes registry updates automatically.

## [0.5.0] - 2026-08-14

### Changed

- **Breaking: access tokens are bound to one resource by default.**
  `RESOURCE_BOUND_TOKENS` no longer has to be switched on; RFC 8707 binding is
  what you get without asking, and the setting only exists to turn it *off*.
  A token issued for `/paperless/mcp` reaches neither another server nor `/hub`,
  and an authorization request that names no resource is refused with
  `invalid_target`.

  **Upgrading:** tokens issued before this release carry no resource and stop
  working, so every connector authorizes once more. To postpone that, set
  `RESOURCE_BOUND_TOKENS=false` — it restores the old behaviour and logs a
  warning on every start. The default also applies to `createHub()` for
  programmatic use.

- **Breaking: `/health` requires a token for `/hub`.** It reports the same
  fleet-wide view as the aggregate — every server's name, state and tool count —
  so a token bound to a single server no longer reads it. Unauthenticated
  liveness monitoring belongs on `/livez`, unchanged.
- The `uv` layer is pinned to a version tag (`0.12.3`) instead of `latest`. The
  digest is unchanged, so the image content is identical; upgrades now arrive as
  readable version bumps rather than opaque digest churn.
- The documentation site builds with VitePress 2. VitePress 1 pins Vite 5,
  which is end-of-life and carries unfixable dev-server advisories; Vite 8 clears
  them. Documentation tooling is not part of the published package or image.

### Added

- Documentation site at [mcp-hub.ni-c.de](https://mcp-hub.ni-c.de) — guides for
  configuration, deployment, clients and security, an architecture walkthrough,
  a troubleshooting FAQ and a full endpoint/meta-tool reference. Built with
  VitePress from `docs/`, which carries its own manifest so the runtime image
  and the test matrix are unaffected, and published to `gh-pages` by
  `.github/workflows/docs.yml`.

## [0.4.0] - 2026-08-13

### Added

- Published on npm as [`@ni-c/mcp-hub`](https://www.npmjs.com/package/@ni-c/mcp-hub)
  (the unscoped name belongs to an unrelated project). `npx @ni-c/mcp-hub`
  starts the hub, `mcp-hub-admin` ships as a second binary; Docker remains the
  recommended deployment. Releases are published via npm Trusted Publishing
  (OIDC, with provenance) from the new `release.yml`, which also creates the
  GitHub release from this changelog.

### Changed

- The version reported by the `/hub` server and the child MCP clients is now
  read from `package.json` instead of being hardcoded in two source files.
- zod updated to v4, the runtime image moved to `node:26-bookworm-slim`, and
  all GitHub Actions moved to their current majors (checkout v7, setup-node v7,
  CodeQL v4, docker/* v4/v6/v7, trivy-action 0.36).

### Fixed

- The `mcp-hub` binary was missing its shebang line, so the npm-installed
  command would not execute on Unix.

## [0.3.0] - 2026-08-13

Security-hardening release; deployment guidance moved to SECURITY.md.

### Security

- Resource-bound access tokens (RFC 8707), opt-in enforcement via
  `RESOURCE_BOUND_TOKENS=true`; access-token TTL down from 24 h to 15 min.
- Offline revocation via `mcp-hub-admin clients list|revoke`
  (`revokedBefore` marker); stricter EdDSA-pinned JWT verification.
- Per-IP rate limits on all auth endpoints before body parsing, a per-client
  request/concurrency gate for MCP traffic, 1 MB body limit after bearer auth,
  server header/request timeouts and browser hardening (CSP, frame denial) on
  the interactive pages.
- `/health` moved behind bearer auth; new unauthenticated `/livez` liveness
  probe (also used by the image `HEALTHCHECK`).

### Supply chain

- Digest-/SHA-pinned base images and Actions, CodeQL + Trivy gates before
  publishing, SBOM and `mode=max` provenance on images, Dependabot for npm,
  Docker and Actions; bundled npm replaced with npm 12 and its two remaining
  vendored CVEs patched in place; `tini` as PID 1, `curl` removed,
  read-only-rootfs compose example.

## [0.2.0] - 2026-08-11

### Added

- `LOG_FILE` mirrors every hub log line into a file with an ISO-8601 UTC
  prefix while leaving the console untouched — a stable path for fail2ban and
  friends (the Docker `json-file` path changes on every recreate and the
  `journald` driver maps all stderr to priority `err`).

## [0.1.0] - 2026-08-11

First public release: serve many stdio MCP servers from one container over
Streamable HTTP — Claude-Code-style `mcpServers` config (1:1 copy), path-based
routing (`/<name>`, `/<name>/mcp`), the `/hub` aggregate with four meta-tools,
a built-in OAuth 2.1 authorization server (DCR, PKCE, per-client approval,
rotating refresh tokens), child supervision with backoff restarts, config hot
reload, native remote `http`/`sse` upstreams and multi-arch images on GHCR.

<!-- #endregion changelog -->
