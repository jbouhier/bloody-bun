# TLS integration review

TLS remains experimental and unaudited. This internal review covers bbun's HTTPS integration on Blood 0.0.28, including Node uploads. The pinned Blood [HTTP](https://github.com/anomalyco/blood/tree/v0.0.28/pkg/http), [TLS and TLS I/O](https://github.com/anomalyco/blood/tree/v0.0.28/pkg/tls) packages own transport and certificate verification. The review covers how bbun uses those interfaces. An external audit remains open.

## Controls and evidence

| Boundary | Implementation | Observable checks |
| --- | --- | --- |
| Caller to fetch worker | [fetch_ca](../bbun/src/https.blood) copies CA bytes before dispatch and rejects disabled verification, identity overrides and client credentials. | [Blood tests](../tests/src/tls_fetch_tests.blood) check six configuration errors and empty or invalid bundles. The [wire tests](../tools/test-web.py) change a byte array immediately after dispatch. The original request succeeds and the next request sees the changed bytes. |
| Worker to HTTP pool | [FetchDriver.start](../bbun/src/fetch_reactor.blood) supplies explicit roots per request or shares the worker's system roots. Blood handles pool selection. | The wire tests alternate system trust, a trusted certificate, an unrelated certificate with the same subject and a combined bundle at one origin. Only requests that trust the listener should succeed. This checks observable behavior without asserting which connection the pool chose. |
| Outbound HTTPS | The fetch worker passes the request CA to Blood and sends the request body over HTTPS. | Python’s TLS server presents a leaf signed by a temporary CA. Only the root is given to bbun. Python checks TLS 1.3, the path and all 65,540 POST bytes. bbun checks the status and echoed body. |
| Local HTTPS | [web.blood](../bbun/src/web.blood) routes same-process HTTPS through the network client. | The wire tests check that the handler stays idle until the caller trusts the generated certificate. A separate process checks that overriding the Host header leaves URL identity checks in effect. |
| Listener and cleanup | [configure_https](../bbun/src/https.blood) rejects client authentication requests and configures HTTP/1.1. [SlotTls](../bbun/src/reactor_tls.blood) tracks handshake, stream and shutdown state. | Blood tests check listener recovery and worker reuse after timeout. Python checks TLS 1.3, HTTP/1.1, keep-alive, multi-record traffic and concurrent progress during a stalled handshake. |

### Same-subject certificates

The wire tests include both bundle orders for certificates with explicit subject and authority key identifiers. With self-signed leaves sharing a subject and no authority key identifier, the 0.0.28 integration on macOS rejected a bundle when the unrelated leaf was first. Bun 1.5.0 accepted both orders. Prefer distinct identities or explicit identifiers for test fixtures. This remains a compatibility gap.

## Reproduce

Follow the [development setup](development.md) and build the CLI first. With OpenSSL available, run `python tools/test-web.py --https` from the repository root and `blood test -k TLS` from `tests`. The [engine workflow](../.github/workflows/engine.yml) runs both suites on Linux x86-64, Windows x86-64 and macOS arm64 when dispatched manually. GitHub Actions requires OpenSSL for HTTPS fixtures. Local runs print a skip message if OpenSSL is unavailable. The wire tests log the tested executable’s SHA-256, Python and OpenSSL versions and successful checks. The temporary credentials are discarded.

To repeat against a packaged release, set `BBUN` to the extracted executable’s absolute path. Record the archive checksum separately from the executable checksum. Save the exact test and runtime revisions, OS and architecture, compiler version, command output, exit codes and any skips. For hosted runs, retain the engine job logs and commit from each platform. The tests run before packaging. The private CA fixture establishes interoperability with Python on loopback. It provides no evidence about public CA coverage, revocation or production suitability.

## Brief for an independent reviewer

1. Record the exact runtime and dependency revisions from [package.lock](../package.lock). Account for changes since this review. Document which platform trust sources each build uses.
2. Review the caller, worker, pool and listener boundaries above against the [runtime contract](runtime.md). Include retries, cancellation, shutdown and handling of temporary key material. Record evidence for each supported OS.
3. Track database clients separately. MySQL uses [its own TLS adapter](../bbun/src/mysql_tls.blood) and [optional live tests](../tests/src/mysql_tests.blood) with a disposable database. PostgreSQL, Redis, registry clients and upstream cryptography are outside this HTTPS review. List the status and scope of any separate upstream assessment.
4. Deliver a dated report with reviewer identity, independence, scope, exclusions, results, remediation owners and retest evidence. Use the [private reporting process](../SECURITY.md) for sensitive details. Keep the experimental designation pending independent review and an explicit support decision.
