# Read power, heat and server health

The XS pod's local controller, BMS-01, needs three answers. How much power is the pod using? Is a network device answering? Is the server healthy? This test runs separate programs on your computer to stand in for the devices. The messages travel over real local network connections. The readings come from the test. The water-cooled P40 also measures heat delivered to the farm.

## Run the protected reads

Use Node 24 and OpenSSL. Run one command at a time from the main project folder.

1. Install the exact SNMP package used by the test. This step needs internet access the first time.
2. Run the bench. Look for an answer from each of the three device types.
3. Run the two test files. The first checks valid and bad device replies. The second checks what reaches the control room when a pod switches to 4G.
4. Run the last command to follow these readings through the pod's saved message list into the control room report.

```sh
npm ci --ignore-scripts --no-audit --no-fund --prefix deploy/snow-v64-protocol
node --no-warnings runtime/snow-v6/bench.js --protected
node --no-warnings tests/snow-v64-protocol.js
node --no-warnings tests/snow-v64-cellular.js
node --no-warnings runtime/snow-v6/review-demo.js --protected
```

You can repeat the protected reads offline once the package is installed. If it is missing, the program prints installation help. The protected run requires the requested security mode even when a read fails.

## Follow one reading

| What to check | What the software does | What a site still has to supply |
|---|---|---|
| Device reads (T02, W02, W03) | Modbus function 04 reads a meter. SNMPv3 `authPriv` checks who sent the reply and hides its contents in transit. Redfish over TLS 1.3 reads a server's health. The software assigns the reading's order before it sends the request. An explicitly unknown capture time or sequence makes the reading invalid. | The meter's register map, the switch's list of readable values (MIB/OIDs), phase units, the BMC's supported Redfish address and a trusted instrument for comparison. A BMC is a server's built-in management computer. |
| Meter settings at capture (T07, W03) | A single PM-01 reply carries eleven values. These are real power (kW), total energy (kWh), apparent power (kVA), power factor, three voltages, three phase currents and neutral current. Each saved value carries the fingerprint of the settings in use at capture. An invalid number spoils that channel. A bad message spoils the full group. The test checks each expected value separately. | Actual register sizes, byte order, wiring, units, scale, current-transformer settings, clock checks and calibration. The demo uses made-up Float32 register positions. |
| P40 heat meter (T02, T07) | HM-FARM answers a read-only Modbus/TCP request through the simulated PCP-01 controller. A single block returns heat power, running energy, flow, supply temperature and return temperature. The signed reports at the pod and control room keep both settings versions across a change. The XS profile uses air and has no heat meter. | The demo reads unit 2. A real meter needs its own confirmed address, units, scale and calibration. |
| Device identity (T03) | The reader and each BMC get separate temporary certificates. Each side checks the trusted issuer and the exact certificate at the other end. During sign-up the BMC proves it has its own TLS key. Before accepting a health result, the reader checks that the current key, device, pod, role and permission still match. Expired, replaced or withdrawn keys fail. Clock rollback also blocks reuse. The SNMP agent gets separate random keys and read-only access. | Snow's approved key issuer, key storage, sign-up and replacement process. |
| Check a server power limit (T06) | The XS demo sets a limit on each of nine simulated BMCs. The reader asks each one separately what limit it kept. When a limit should end, it checks all nine again. If it cannot confirm removal, it holds new local jobs. The protected report lists the replies in `wireCaps`. | Actual server settings, supported Redfish controls, signed site priorities and measured time to apply or remove a limit. |
| 4G catch-up (T01, W01) | Fibre sends up to eight saved records per page. A new 4G page holds two by default, with a choice of one to eight. A page already sent keeps its signed bytes while it waits for a receipt, even if the link changes. The control room shows what arrived, the path used, which records are still behind and whether the view is old. A repeated page is counted once. | Carrier speeds, delays, local policy, VPN setup and routes on different ground. This test limits records per page. |

A zero-current reading is a usable answer. A missing reply, wrong device, old reading, bad value and an unhealthy server have different results. A failed secure connection leaves the value unavailable. The test server accepts reads only.

**Protocol details for checking packets.** The locked package is net-snmp 3.29.3 plus two dependencies. It sets up SNMPv3, HMAC-SHA-256 and AES-128-CFB. The test uses an automatically chosen UDP port. The reader checks the named test item, its ASN.1 data type and a valid current. The Redfish reader checks the ComputerSystem address, type, ID and Health. The example item lives under a documentation-only enterprise number. Snow's articles `path-10-bms`, `part-bms` and `part-mgmt_sw` describe the collection route through R1-MGMT. The example addresses and security profile were chosen for this project. [Snow Power manual](https://power.snowpod.eu/) · [DMTF Redfish model](https://redfish.dmtf.org/schemas/DSP0268_2026.1.html) · [Documentation enterprise number](https://www.rfc-editor.org/rfc/rfc5612)
