# Does a pod have enough network capacity for a job?

Two fibre cables can fail together if they share a trench. A link can also be up but too full for a new job. Snow Nexus checks both before it offers work to a pod. The farm routes and speeds in this demo are examples. [Snow's distributed design](https://snowpod.eu/blog/lessons-from-life-on-earth/)

## Try the test

Run this check from the main project folder.

```sh
node --test tests/network.js
```

Look for cases where a job uses the other route and cases where it must wait. A job that needs 3 Mbit/s cannot combine two paths that each have only 2 Mbit/s left. It needs one path that can carry the full rate. Mbit/s means millions of bits per second.

## Follow one decision

1. List each pod's working links and their limits. A path includes the last stretch to the farm, a regional route and a shared upstream allowance. Two routes may share a trench or a service allowance. The northern farm has a shared construction risk.
2. Keep the earlier reservations of disconnected jobs on their original paths. A broken link has zero free capacity. If its new limit falls below what was reserved, show that shortfall. If the previous path is unknown, pause new network grants until the record can be checked.
3. Check each suitable destination without taking any capacity yet. At the selected destination, reserve the full rate on every part of one working path. Try another eligible path when one part is full. Otherwise leave the job waiting.
4. Read the result for each link. It gives the limit, reserved and remaining rates, any shortfall, which paths are up, which failures they share and which route each job took.

## Work through a transfer

A checkpoint is the saved position of a running job. A 1 MiB checkpoint is 1,048,576 bytes, or 8.388608 million bits. Finishing the transfer in four seconds needs at least **2.097152 Mbit/s**. If the new job also needs 1 Mbit/s to run, the destination needs **3.097152 Mbit/s** during the transfer. When a source pod is named, its path also needs 2.097152 Mbit/s. A common physical segment is charged for each crossing. A common service allowance counts the transfer once.

The test checks a missing endpoint or deadline, a lost route, a reduced limit, jobs competing across pods, an unknown reservation and a transfer that cannot finish on time. These checks cover R05 and R10. This particular network test assumes a checkpoint is ready. The [engineering run](snow-v64-acceptance.md) separately saves and resumes a real test CPU job. Site-wide reservations, actual network speed, queue delays, retry traffic, GPU compatibility, customer consent and surveyed routes need their own evidence.
