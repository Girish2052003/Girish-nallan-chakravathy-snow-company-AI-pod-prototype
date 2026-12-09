# How each pod proves who sent a message

When a pod reports that a job has stopped, the centre needs to know **which pod** sent that reply. In the five-gateway demo each pod has its own identity. The optional secure link makes the sender and receiver prove their identities to each other. This is called **mutual TLS**, or mTLS.

## Try it

1. Install Node 24 and OpenSSL 3. Check that running `openssl version` prints its version.
2. From the project folder run `node runtime/demo.js --mtls`. Open the local dashboard address printed in the terminal. The browser uses local HTTP. The five gateway processes now send readings, ask for work and return results over TLS 1.3.
3. Type `quit` in the same terminal to stop the demo. Run `node --test tests/mtls.js` to check successful messages and the refusals below.

The ordinary `node runtime/demo.js` mode needs Node only. It also runs on your computer and uses a separate random token (a secret string) for each gateway.

## What happens at startup?

1. The launcher creates a temporary certificate issuer (CA), one server certificate for `127.0.0.1` and one client certificate per pod. All last one day. OpenSSL writes the files in a private temporary folder. The launcher removes that folder after making the certificates, including after a handled error.
2. The launcher gives each gateway its private key, its certificate, the public CA certificate and that pod's token over a private process connection. The running programs keep their keys in memory. Restart the demo for fresh identities after one day.
3. The gateway checks the server's certificate and local address. The relay checks who issued the gateway's certificate, its exact fingerprint, and that pod's token. A valid certificate for pod A paired with pod B's token is rejected.
4. The relay forwards three requests to the central program on the same computer. They are `POST /api/telemetry`, `GET /api/dispatch` and `POST /api/result`. The central program checks the pod and its current start-up identity (boot ID), the form of its data, the order of its messages and its assigned work.

## What should the checks show?

The test starts five real gateway processes, reads a simulated frequency meter at each one and checks their work replies. It also tries a wrong token, a different pod ID in the data, missing or untrusted certificates, an old boot ID, an unencrypted client URL, an unsupported TLS version and a dashboard request on the gateway-only relay. These should all fail.

The encrypted connection ends at the local relay. The local browser and local central HTTP service assume the person using the host is trusted. The separate meter bench is read-only. This launcher exercises R11 and part of R16. The [engineering walkthrough](snow-v64-device-reads.md) tests device sign-up, replacement and withdrawal in a different fixture. A farm deployment still needs real key storage, ongoing renewal and revocation, protected site networks, actual devices and independent safety equipment. A forced stop while the launcher is creating certificates may leave its private temporary folder on the host. [Node TLS API](https://nodejs.org/api/tls.html) · [OpenSSL certificate manual](https://docs.openssl.org/3.0/man1/openssl-req/)
