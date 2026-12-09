# Isolated OOB network run 48379282104

On 9 December 2026 the disposable Linux CI runner completed the W02 network exercise. Its [raw log](run.log) preserves the actual application responses and negative checks. The [receipt](receipt.json) records the source identities, archive and member hashes, and hashes of the workflow, harness and statically named local code dependencies. [GitHub job](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/48379282104/job/148572528064) · [GitHub artifact](https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/48379282104/artifacts/16320369589)

| Exercise | Recorded result |
| --- | --- |
| OOB reporting | A WireGuard handshake completed. The test NOC received the XS snapshot from the expected OOB source address. |
| BMC management | The enrolled, mutually authenticated Redfish read succeeded, returned UNAVAILABLE when the management VLAN lost its port, then succeeded again. |
| Isolation | Tenant-to-NOC, tenant-to-management and unsolicited NOC-to-management reads timed out. The tenant restriction also held after recovery. |
| Link failures | Removing primary carrier moved the endpoint route to the separate synthetic cellular link. Remote reads timed out when both paths were down. Both applications still responded locally. Restoring carrier recovered the read and then restored the preferred path. |

GitHub tested merge commit `b1a2792b58d9ea1053ab1258febc10b4fb02bced`. Its tree `a261698a106c4b03a2d62db5f59599f2ebdb5025` also belongs to PR head `6f74302eff25db269de23245e0e88ab32488e218`. To reproduce, use that revision and follow the [network exercise instructions](../../../deploy/snow-v64-network/README.md). To compare a later checkout with this test, check the source hashes in the receipt and rerun the exercise when inputs change.

The original 1,002-byte GitHub ZIP passed the recorded SHA-256 and CRC checks. Its three members contain the tested commit, the source tree and the reviewed assertion log. The log contains private-range and benchmarking-range addresses from the generated fixture. This result covers Linux namespaces, VLANs, encrypted transport and synthetic application reads. Physical carriers, installed VLAN configurations and site acceptance remain open.
