# @ottili/foundation-capabilities

Ottili Foundation v2 package, stage **D0**.

Runtime support (declared): `B / - / S / -` (B/N/S/T).
Runtime support proven by the D0 packed-consumer harness: `S`.

Public subpaths: `.`, `./capability`, `./actions`, `./approvals`, `./files`, `./flows`, `./integrations`, `./notifications`, `./search`, `./settings`, `./dashboard`, `./registry`, `./legal`.

D0 contains no domain logic and no service behavior. It fixes the package identity,
export surface and dependency edges so consumers can be tested against real artifacts.
