# IDS implementation evidence

`intrusion-before.log` records the previously absent module; it is a missing-feature witness, not a physical alarm failure. `intrusion-first-expanded.log` records an authored test-harness error: a promise rejection was initially checked as a synchronous throw. The test was corrected to await the rejection. No runtime guard was weakened. `intrusion-final-authored.log` is the actual focused passing command. Independent tests and exact frozen source hashes are in the adjacent reviewer folder. Full candidate acceptance is separate.
