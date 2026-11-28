# Reading one input register over Modbus/TCP

In the distributed demo, each gateway reads its synthetic grid frequency from a small local Modbus/TCP peripheral. A TCP request, response, decoder and gateway telemetry sample run on each sampling cycle. The peripheral binds an operating-system-assigned port at 127.0.0.1. The private register map below belongs solely to this fixture.

Run the distributed demo from the repository root with `node runtime/demo.js`. Look for `grid_frequency` under the gateway's point readings. It reads **49.9 Hz** with quality **SIMULATED**. Standalone browser simulation has no gateway TCP process. For independent repeatable wire checks run `node tests/modbus.js`.

| Field | Bench v1 value |
|---|---|
| Operation | Function 04, read one input register |
| Register map | Unit ID 1, zero-based protocol address 0, quantity 1 |
| Representation | One unsigned 16-bit big-endian word, 0.1 Hz per count |
| Normal reading | Raw value 499 gives 49.9 Hz |
| Transport | One loopback TCP connection per read; no external host, serial port or field-device configuration |
| Deadline | 500 ms for connection and complete reply |
| Output | `{quantity: "grid_frequency", unit: "Hz", value: 49.9, quality: "SIMULATED"}` |

## Wire example

For transaction ID `0x1234`, a successful request and reply contain these bytes, shown in hexadecimal.

| Message | Transaction | Protocol | Length | Unit | Function | Remaining data |
|---|---|---|---|---|---|---|
| Request | 12 34 | 00 00 | 00 06 | 01 | 04 | 00 00 (offset) 00 01 (count) |
| Reply | 12 34 | 00 00 | 00 05 | 01 | 04 | 02 (bytes) 01 F3 (499) |

The length counts all remaining bytes including the unit identifier. The reader assembles fragmented replies and checks the transaction, protocol, length, unit, function and byte count. A transport failure, deadline or device exception yields a null value with quality `UNAVAILABLE`. Malformed or truncated frames produce `INVALID`. A missing response never turns into 0 Hz or reuses a prior good reading.

The unit, offset, scale and value were selected for exercising the software. There is no vendor register map behind them. The emulator accepts the one documented read. Its resources hold synthetic telemetry and expose no actuator operations. Classic Modbus/TCP on loopback has no per-peer authentication in this bench. The gateway separately authenticates its telemetry submission to the fleet service.

The protocol reference is Modbus Application Protocol V1.1b3, section 6.4, together with the header and framing description in the Modbus Messaging on TCP/IP Implementation Guide v1.0b. [Modbus Organization specifications](https://www.modbus.org/modbus-specifications)

## Evidence boundary

This bench supplies runtime evidence for R02 (normalized device readings) and exercises the R11 telemetry path through the distributed demo. On 29 November 2026 the normal launcher and its five gateway processes returned 49.9 Hz with simulated quality for all five pods through the fleet API on Node 24.22.3.

The wire tests use an independent byte vector and a disposable TCP peer for fault cases. They cover raw-value scaling, fragmented replies, transaction, protocol, length, unit, function and byte-count mismatches, extra or missing bytes, device exception, parallel reads, transport failure, deadline and closure. This checks one function, quantity, register and synthetic peripheral. A field pilot would require an approved meter model and read map, verified scaling, quality/time semantics, access controls, and comparison with a calibrated instrument under the site owner's authority.
