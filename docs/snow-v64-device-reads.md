# Protected device reads

The operator selects a transport profile explicitly. The protected fixtures still use fictional resources, generated credentials, ephemeral ports and the local loopback interface. The protocol reads have real network peers. The current and health values are simulated.

| Source requirement | Implemented contract | Remaining evidence |
| --- | --- | --- |
| T01, W01. Cellular failover changes what the NOC can see. | New pages on 4G carry up to two records by default, configurable from one to eight. Fibre carries up to eight. During catch-up the NOC shows actual delivered count, transport, original page path, known sequence lag and stale/incomplete status. A page awaiting an acknowledgement keeps its signed bytes across a link change. The receiver deduplicates replay. | The fixture budget is a count of journal records. Carrier bandwidth, cellular latency, congestion, site policy, VPN and physical path diversity need site evidence. |
| T02, W02, W03. BMS-01 collects device readings across its field and management interfaces. | The existing Modbus FC04 read can run alongside an SNMPv3 USM authPriv GET and a Redfish ComputerSystem GET over TLS 1.3. All return through the existing quality normalizer. An explicit unknown capture time or sequence returns invalid. The collector allocates the ordering sequence before each socket read. | Installed register layout, site MIB/OID, per-phase units, supported BMC resource and independent instrument comparison. |
| T07 and W03. PM-01 electrical values retain the configuration used at capture. | One read-only FC04 frame carries kW, cumulative kWh, kVA, power factor, three voltage channels, three phase-current channels and neutral current. The demo reads the configuration before collection and passes all eleven values through the normal edge journal to the NOC. Each saved record contains that configuration hash. A nonfinite value invalidates its channel. An invalid frame invalidates the block. The test checks each channel against a separate expected value. | Synthetic Float32 positions and capture time represent this fixture. Installed register widths, byte/word order, phase mapping, scaling, CT settings, synchronization and calibration need site confirmation. |
| T03. Devices need separate identities. | Each protected Redfish endpoint and collector gets a separate ephemeral X.509 certificate. Both peers validate trust and pin the permitted leaf. The BMC proves possession of its actual TLS leaf key during the pod's Ed25519 enrollment. The collector also checks the current pod, BMC identity, role, health scope and key at TLS verification and again before accepting the response. Revocation, expiry, clock rollback and key rotation deny the old leaf. The SNMP agent issues a separate per-fixture read-only USM identity with random authentication and privacy keys. | These credentials are created in the local fixture. Snow's actual provisioning, approved trust anchors, keystores and operational rotation/revocation need separate evidence. |
| Evidence quality under failure | Authenticated GET, zero current, unhealthy BMC, missing replies, malformed values, wrong resources and stale samples have explicit outcomes. Wrong identity or unavailable secure transport leaves the reading unavailable. No request selects a fallback transport. | Actual device timeout settings, capture clocks, calibration, field network and physical readback. |

With Node 24 and OpenSSL installed, execute the complete protected-profile exercise from the repository root.

```sh
npm ci --ignore-scripts --no-audit --no-fund --prefix deploy/snow-v64-protocol
node --no-warnings runtime/snow-v6/bench.js --protected
node --no-warnings tests/snow-v64-protocol.js
node --no-warnings tests/snow-v64-cellular.js
node --no-warnings runtime/snow-v6/review-demo.js --protected
```

The locked dependency is net-snmp 3.29.3 with two transitive packages. It handles SNMPv3 discovery, HMAC-SHA-256 and AES-128-CFB. The fixture agent binds an OS-assigned UDP port and registers one read-only scalar under the documentation PEN. A successful read must return that scalar, the expected ASN.1 type and a valid current. The Redfish fixture reads one ComputerSystem resource and checks its URI, type, ID and Health. The HTTPS server denies writes. Install the dependency once to run the SNMPv3 tests offline. A missing package when requesting authPriv stops the fixture with an installation diagnostic.

The Snow Power field manual articles `path-10-bms`, `part-bms` and `part-mgmt_sw` describe the collection protocols and the route through R1-MGMT. The selected authentication algorithms, example OID, TLS profile and mock URI are engineering choices. [Snow Power manual](https://power.snowpod.eu/) · [DMTF Redfish data model](https://redfish.dmtf.org/schemas/DSP0268_2026.1.html) · [documentation enterprise number](https://www.rfc-editor.org/rfc/rfc5612)
