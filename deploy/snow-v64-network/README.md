# Test the private network a pod uses for management

A customer job should not reach a server's management computer. A broken management link should not look like the whole farm lost internet. This exercise creates those two networks on a disposable Linux host and checks what can cross between them. The management path is often called **out of band (OOB)**.

1. Use the [main test instructions](../../README.md) to run the [GitHub network check](../../.github/workflows/snow-v64-network.yml). Open its saved log.
2. Find the successful read from the XS to the control room and its observed source address. The collector also reads the test server's BMC (management computer) through Redfish over TLS 1.3. Both ends check certificates. Cutting only the management port gives `UNAVAILABLE`. Putting it back gives a fresh reading.
3. Find the refused customer-network and unexpected incoming connections. A separate firewall counter confirms the block.
4. Find the fibre cut and the switch to cellular. With both links cut, remote reads fail even though both programs are healthy. Restore the links. Reads work again and the customer network still cannot enter the management network.
5. The final line must say `RESULT=PASSED`. It appears only after the allowed reads, refusals, connection checks, routing and recovery all pass.

## Run it yourself on Linux

Use a disposable machine that allows privileged Linux network namespaces. It needs Node, iproute2, WireGuard tools and kernel support, nftables, curl and iputils. From the project folder run `sudo bash deploy/snow-v64-network/check.sh`.

Linux creates four private network spaces, a bridge that separates traffic by VLAN tags (802.1Q), two model links and a real encrypted WireGuard tunnel. An outer private space isolates the network, processes and mounts. The test uses private addresses and temporary keys. The outer space has no default route to the internet. Saved results contain readings, outcomes and the source revision. An installed network still needs actual routes on separate ground, real providers, switches and site key management.
