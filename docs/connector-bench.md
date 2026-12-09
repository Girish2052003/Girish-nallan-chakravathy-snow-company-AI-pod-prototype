# See a gateway read a meter

Five little meter programs stand in for the five farms. On every sampling cycle, each gateway sends a real TCP request to its meter on this computer and waits for a reply. Modbus is the message format they use. The meter addresses belong to the demo.

1. From the main project folder, run `node runtime/demo.js`.
2. Open the printed address. Look for `grid_frequency` under a gateway's sensor readings. Expect **49.9 Hz** with quality **SIMULATED**. Hz means cycles per second.
3. Type `quit` in the launch terminal. Run `node tests/modbus.js` to check normal, late and broken replies. Opening the dashboard HTML on its own runs the browser model. The launcher is needed for the real TCP exchange.

## Where does 49.9 come from?

The gateway asks meter number 1 for one input register (a numbered slot that holds a value). It uses function 04 and address 0. The value comes back as an unsigned 16-bit whole number. Its first byte holds the higher part of the number. The scale is 0.1 Hz per count. The raw reading **499 × 0.1** gives **49.9 Hz**.

The meter uses a free port at `127.0.0.1`, the address of this same computer. Each read gets one TCP connection and a 500 ms deadline for both connecting and receiving the full reply. The result is `{quantity: "grid_frequency", unit: "Hz", value: 49.9, quality: "SIMULATED"}`.

## Check the bytes

For request ID `0x1234`, the messages look like this. Each pair of hex digits is one byte.

| Message | Request ID | Protocol | Length | Meter | Function | Remaining bytes |
|---|---|---|---|---|---|---|
| Request | 12 34 | 00 00 | 00 06 | 01 | 04 | 00 00 (start address) 00 01 (count) |
| Reply | 12 34 | 00 00 | 00 05 | 01 | 04 | 02 (number of data bytes) 01 F3 (499) |

Length counts the bytes from the meter ID onward. The reader can put a reply back together when it arrives in pieces. It checks the ID, protocol, length, meter number, function and byte count. If the meter returns an error, the link fails or time runs out, the value is `null` and quality is `UNAVAILABLE`. Bad or cut-short data gives `INVALID`. A timeout cannot turn into a false 0 Hz or an old good reading.

## What was measured?

On 29 November 2026 all five gateways reported 49.9 Hz with simulated quality through the fleet API on Node 24.22.3. Tests use an independently prepared byte sequence and a temporary TCP program. They check scaling, split replies, every field above, missing and extra bytes, device errors, reads at the same time, a broken connection, timeout and shutdown. This bench tests the R02 meter path and its R11 trip to the centre.

The demo meter accepts this one read. Classic Modbus/TCP here has no per-device identity check. The gateway separately proves its identity when sending readings to the centre. The [engineering meter guide](snow-v64-device-reads.md) covers the protected profile and its eleven electrical channels. Real meters need a supplier's address map, verified scale and clock, approved access and comparison with a calibrated meter. [Modbus specifications, function 04 in section 6.4 and TCP/IP message header](https://www.modbus.org/modbus-specifications)
