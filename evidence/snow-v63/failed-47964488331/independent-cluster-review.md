# Independent review of isolated cluster run 47964488331

**Result: passed within the explicit isolated fixture scope.** The retained evidence supports **verified in an isolated cluster** for this deployment exercise. No material evidence inconsistency or disclosure blocker was found. No hardware or production flag is promoted.

## Exact provenance

The published PR head is `7c36b5f991ab2b36b3ca4cb78ff79399bcc14d5b`; GitHub actually tested synthetic merge `fe26531ecdc87804d07e567addbe34902c08899b`. Its tree `fe499db6eee9772b6922232aa56361bb2fc0238a` exactly equals the independently reviewed local candidate `f45cf51bb7a2588a8807cfcc80d727509dfc670d`. All **989 source hashes** match the exact Git blobs, with no missing, extra or differing source paths.

Artifact **16125091497**, job **147134867992**, is **224,024 bytes**, SHA-256 `c24bba499508e1fb59b630d7fe14639eb819712d8bca08f260ec605e31fae95a`. All **42 ZIP members** passed CRC and match their extracted copies; all **41 manifest-listed member hashes** match. The copied acceptance script and fixture manifest match the source inventory. The built image retains the tested synthetic merge revision label.

## Actual observations and negative paths

| Exercise | Actual recorded evidence |
|---|---|
| Start with one XS and one NOC | Initial XS completed two synthetic CPU jobs; NOC had a signed XS projection at cursor 5. P40 cursor remained 0 until the later scale-up. |
| Cut actual cluster traffic | Removing the XS network-policy label produced recorded transport timeouts, an empty active CPU lease, stopped execution and a queued observation. Its simulated plant link still read FIBRE, so this was a real cluster traffic restriction rather than changing only a model flag. |
| Keep local behavior during outage | Local ash became true at the advancing local model tick, with two queued observations. The NOC retained its older ash=false projection explicitly marked `STALE_OBSERVATION`. |
| Replace NOC while source is unreachable | Process boot changed. Origin, cursor, head, saved records, snapshot, original receipt time and ownership reservations remained exactly equal. The source remained visibly stale. |
| Reconnect durably | NOC cursor advanced from 6 to 11, original saved-record prefix stayed identical and the ash observation arrived. XS queue drained to zero and its same-owner CPU leases resumed. |
| Add P40 | The second profile joined with 21 modeled servers. Its missing thermal inputs remained explicitly UNKNOWN; this is no physical thermal acceptance. |
| Transfer portable work safely | Desired move is event 47; P40 still receives an empty offer at event 49; XS current-revision stop/readback is event 53; P40 receives the portable job at event 55. The worker history records no running CPU/active lease/termination pending at the source readback. Pinned work remains at XS. The portable job's actual synthetic CPU digest matches across source and destination. |
| Replace XS without stealing old ownership | Reporting origin and local ash persist, and telemetry is acknowledged. The new CPU boot is denied with `OBSERVATION_REJECTED_409`, no active lease and zero completed jobs. This preserves the deliberately open old-owner recovery boundary. |

Final resources contain one actual kind node, three Running fixture pods, three Bound PVCs and three NetworkPolicies. Both Calico pods are Running. The recorded setup has 29 exit-zero commands; acceptance has 51 exit-zero kubectl commands. Expected network timeouts and ownership rejection are retained negative readbacks. Both result layers exit zero without hardware or production acceptance.

## Disclosure

Every payload is UTF-8 text; 26 JSON files were parsed. No private-mail/reference match, private key, recognizable access credential, signed URL secret, kubeconfig credential, copied SQLite database, or complete retained Snow source article/corpus was found. Structured JSON contains zero Kubernetes Secret objects and zero nonempty `data`/`binaryData`/`stringData` maps. Eighteen `secretName` occurrences are configuration references only. The Calico mailing-list citation is unchanged public upstream material. The report includes the hash of every reviewed member.

## Limits

This is a **one-node** cluster exercise with local-path storage, actual container CPU execution and synthetic plant observations. It does not validate physical WAN carriers, multi-host failover, production identity, GPUs, installed Redfish/UPS/control behavior, calibrated meters, real ash detection or field operations. The observed event ordering is one concrete trace, not an unbounded proof.

Safe old-CPU-owner recovery remains open by design. W35 IDS delivery is not executed by this cluster scenario. Full 47-command software/browser evidence remains a separate acceptance artifact; combining it must verify identical source, tested commit and tree. This reviewer inspected retained evidence and did not rerun the cluster. Disclosure checks are bounded to the exact listed bytes and known detection methods.

Machine-readable report SHA-256: `041e6aaeb014053d3bbd83a1685e08f39b2f024249d50ac8e34edcc54f50f808`.
