# Gateway transport in the demonstration

Run `node runtime/demo.js --mtls` with Node 24 and a local OpenSSL 3 executable. Each of the five gateway processes then uses TLS 1.3 for its telemetry submission, dispatch poll and workset acknowledgement. The dashboard address printed at startup is still local HTTP. The default `node runtime/demo.js` mode uses HTTP over loopback and a per-gateway bearer token, and requires only Node. Both modes are network-local simulations.

## Identity and path

1. The launcher creates a temporary certification authority (CA), one server identity with a 127.0.0.1 IP subject alternative name, and an independent client identity for every pod. Authority and leaf lifetimes are one day. OpenSSL creates its working files in a private temporary directory that the launcher removes immediately after issuance, including on a handled failure.
2. The launcher supplies each edge with its own client certificate and private key, the public CA certificate and its own random bearer token through child-process IPC. The keys used by running processes remain in their memory. A new run generates new identities.
3. The edge verifies the server certificate chain and loopback IP. The relay requires and verifies the client certificate under the run's CA. It looks up the TLS peer's certificate fingerprint and compares the supplied bearer with the token for that specific pod. A valid certificate for one pod cannot use another pod's token.
4. The relay exposes only `POST /api/telemetry`, `GET /api/dispatch` and `POST /api/result`. It forwards those requests to the central API on loopback HTTP, supplying the bound credential and the gateway's boot identifier. The central service retains its normal identity, data-shape, sequence, boot and workset checks. Dashboard and operator routes stay outside this listener.

The local relay and central service run in the same launcher process. TLS terminates at that relay. The central HTTP endpoint remains available on loopback, and the HTTP operator UI assumes a trusted local user. The Modbus fixture uses its own local synthetic read-only connection. A host compromise or leaked local bearer is outside the protections demonstrated by this configuration. The prototype implements no production enrolment, certificate revocation service, unattended rotation or multi-host trust deployment. For runs exceeding the certificate lifetime, restart the simulation to generate new identities. After forceful termination during issuance, a private working directory may require cleanup on that host.

## Checks and reproduction

Run `node --test tests/mtls.js`. The tests exercise successful authenticated telemetry, dispatch and result submission, plus each of the following boundaries:

- Wrong bearer for an otherwise valid certificate and mismatched payload pod.
- Missing client certificate, untrusted client issuer and untrusted server issuer.
- Superseded or incorrect gateway boot identifiers.
- Unsupported TLS version, unencrypted client URL, and non-gateway routes on the relay.
- The regular `--mtls` launcher with five gateway OS processes, confirmed workset readbacks and simulated measurements obtained from the loopback Modbus/TCP bench.

These checks provide transport evidence for R11 and part of R16. Multi-host routing, segmented OT networks, real meters and hardware interlocks require separate verification. Relevant implementation references are [Node's TLS API](https://nodejs.org/api/tls.html) and the [OpenSSL certificate request manual](https://docs.openssl.org/3.0/man1/openssl-req/).
