# n8n public DNS drift check

This manual, self-hosted workflow compares the A records for 1 to 10 public
hostnames with expected IPv4 addresses using the existing MVIA 0.2 DNS
diagnostic. It validates the configuration before making DNS requests, then
returns per-host `match`, `mismatch` or `error` results and run totals. A
transport-level HTTP failure stops the run. The workflow reads DNS only; it
does not change records, check Cloudflare account configuration, schedule
checks or send alerts.

## Setup

Use the [source repository](../..) version 0.2, not the older 0.1.0 PyPI
release, which does not include this API. On a trusted single-user machine:

```bash
git clone https://github.com/berrystocksolutions/multi-vendor-infrastructure-automation.git
cd multi-vendor-infrastructure-automation
python3 -m venv .venv
.venv/bin/pip install -e .
.venv/bin/uvicorn mvia.api.app:app --host 127.0.0.1 --port 18764
```

In a self-hosted n8n instance on the **same host and network namespace**, import
[`dns-check.json`](dns-check.json). In **Configure DNS checks**, edit
`checksJson` as a JSON array of up to 10 objects:

```json
[
  {"hostname": "example.com", "expectedAddress": "192.0.2.10"},
  {"hostname": "example.net", "expectedAddress": "192.0.2.11"}
]
```

Replace both documentation-only addresses with expected A records for hostnames
you are authorized to inspect. `192.0.2.10` and `192.0.2.11` are reserved
examples, not actual records for those domains. Hostnames must be unique,
fully-qualified DNS names; expected addresses must be IPv4. Run the manual
trigger and inspect the final summary. Other returned A records are allowed,
but the expected address must appear for a `match`.

## Security and limits

The API is unauthenticated. Keep it bound to loopback, use it only in a trusted
local environment, and stop it when finished; loopback alone does not isolate
other local users or processes. Do not expose it through a proxy, tunnel or
public interface. The workflow does not use or expose the separate enterprise
MCP service. n8n Cloud, Docker configurations with separate network namespaces
and remote n8n instances cannot reach this loopback address as written.

n8n's SSRF protection may block loopback requests. Do not disable or weaken
security controls to run this example on a shared or production instance. The
DNS diagnostic requires targets to resolve to publicly routable addresses;
private names and IP literals are rejected. A batch is limited to 10 checks.
n8n execution logs contain hostnames and DNS answers; follow your retention
policy.

The committed Node.js tests check the workflow graph and exercise its
configuration, classification and summary code with synthetic results. They do
not run an n8n server or contact a DNS service. Validate the workflow in a
disposable local n8n instance before relying on it. This is a manual example,
not a production monitoring or alerting service.
