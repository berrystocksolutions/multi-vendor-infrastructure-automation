# Open WebUI inventory drift tool

This tool compares two supplied JSON inventories with the published
`multi-vendor-infrastructure-automation` library. It is read-only: it does not
discover resources, access cloud accounts or make infrastructure changes. It
reports changed, missing and unexpected identities and changed field names, but
not attribute values. A match means only that the supplied non-empty inventories
match; their scope, origin and completeness are not verified.

## Install

For Open WebUI 0.14.3, preinstall the dependency into the Python environment used
by the Open WebUI server:

```bash
python -m pip install 'multi-vendor-infrastructure-automation==0.1.0'
```

In **Workspace > Tools**, create a tool, paste the contents of
[`infrastructure_drift.py`](infrastructure_drift.py), review the code and save.
Enable it in a chat that supports tool calling. Open WebUI can also install the
dependency from the file's `requirements` header; for production, its
[documentation](https://docs.openwebui.com/reference/plugins/#external-packages)
recommends preinstalling dependencies and disabling runtime pip installation.
Dependency resolution and conflicts must be reviewed for each deployment.
Open WebUI's Tool Sandbox does not support third-party packages, so this tool
requires the standard, unsandboxed tool mode.

Test with synthetic data. Supply both inventories explicitly; for example:

```json
{"schema_version":1,"resources":[{"provider":"cloudflare","kind":"dns_record","id":"example","name":"api.example","attributes":{"content":"192.0.2.10"}}]}
```

Compare that inventory with an otherwise identical one whose `content` is
`192.0.2.20`: the result should report one changed item and the `attributes`
field. Both inputs must contain at least one valid resource, and each is limited
to 128,000 UTF-8 bytes.

Tool code executes on the Open WebUI server. Review and restrict who can install
and use tools. Inventory identities may be sensitive, and inputs and results
may be visible to the selected model and chat storage; only share data your
organization permits. Do not use this example as an authorization control or
evidence that an environment has no drift.

## Local checks

With the same released dependency installed:

```bash
cd examples/openwebui
python -m unittest -v
```
