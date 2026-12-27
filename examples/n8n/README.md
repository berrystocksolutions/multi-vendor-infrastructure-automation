# n8n public DNS check

This self-hosted workflow calls the existing MVIA 0.2 DNS diagnostic and checks
whether a public hostname has a specified A record. It fails the execution if
the API fails, the diagnostic reports an error, or the expected address is
absent. It performs DNS reads only; it does not change DNS configuration, check
Cloudflare account configuration or prove that a zone is healthy.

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
[`dns-check.json`](dns-check.json). In **Configure DNS check**, enter a public
hostname and an expected IPv4 address. The example address `192.0.2.10` is a
documentation placeholder, not a real value for `example.com`. Run the manual
trigger and inspect the final node's result. The check requires the expected
address to be present; other returned A records are allowed. DNS answers can
change or vary between resolvers, so pick a suitable expectation.

The API is unauthenticated. Keep it bound to loopback, use it only in a trusted
local environment, and stop it when finished; loopback alone does not isolate
other local users or processes. Do not expose it through a proxy, tunnel or
public interface. This workflow does not use or expose the separate enterprise
MCP service. n8n Cloud, Docker configurations with separate network namespaces
and remote n8n instances cannot reach this loopback address as written.

n8n's SSRF protection may block loopback requests. Do not disable or weaken
security controls to run this example on a shared or production instance.
The DNS diagnostic requires the target to resolve to publicly routable
addresses; private names and IP literals are rejected. Only query names you
are authorized to inspect. n8n execution logs may contain hostnames and DNS
answers; follow your data retention policy.

Tested with self-hosted n8n 2.50.20 and the MVIA 0.2 source. The workflow is
an example for manual execution, not a production monitoring or alerting
service. It includes no notification destination or scheduling.
