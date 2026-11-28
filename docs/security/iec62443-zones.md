# GridLens zones and conduits (IEC 62443 style)

GridLens is a course prototype. This page applies the zone-and-conduit idea of IEC 62443-3-2 to it: group assets with
the same security needs into zones, list every path between zones as a conduit, and give each conduit a target
security level (SL-T) in the sense of IEC 62443-3-3. It is a design sketch, not a risk assessment or a certification.

Security levels, in short: **SL 1** protects against casual or accidental misuse; **SL 2** against intentional attacks
with simple means, few resources and general skills; **SL 3** against sophisticated attacks with moderate resources
and control-system knowledge; **SL 4** against well-resourced, sophisticated attacks.

## Zones

| Zone | What is in it | In GridLens |
|---|---|---|
| Z1 Internet / visitor | browsers of visitors, operators and approvers; the OpenADR utility (VTN) side | real (any browser) |
| Z2 Cloud EMS | the GridLens API, web app, SQLite store, run files, audit log, copilot | built (`api/`, `apps/web/`) |
| Z3 Plant control | battery management, diesel controllers, PV inverters, protection relays | **not built**; simulated inside Z2 |
| Z4 Field devices | meters, irradiance sensors, breakers, tenant feeders | **not built**; data come from files |

## Conduits

| Conduit | Between | Protocol and direction | Authentication | SL-T | GridLens today |
|---|---|---|---|---|---|
| C1 | Z1 → Z2 | HTTPS, browser to API (Vercel rewrite of `/api/*` to Render) | signed session cookie; role per account; `X-Requested-With` header on writes | 2 | demo sign-in without passwords (labelled local-only); headers, size limit and rate limits in `api/gridlens_api/security.py` |
| C2 | Z1 ↔ Z2 | HTTPS, OpenADR 3-shaped API, utility to park | OAuth-style client credentials, short-lived bearer tokens | 2 | planned in Plan 6 Task 3 |
| C3 | Z2 → Z3 | set-points from EMS to plant control (one way; read-back of status) | mutual authentication, signed commands, allow-listed set-points | 2 | simulated: the safety layer inside the simulator clamps every set-point |
| C4 | Z3 ↔ Z4 | fieldbus (e.g. Modbus, IEC 61850) | per device; usually none on legacy fieldbus | 1–2 | not built |
| C5 | Z4 → Z2 | measurements to the EMS, via a historian or gateway | gateway authentication; plausibility checks on values | 2 | plausibility guard planned in Plan 5 (study CY1); data are read from files |

## What GridLens implements, and what a real deployment would add

| Requirement area | GridLens | A real deployment would add |
|---|---|---|
| Identification and authentication | demo accounts, signed cookies (`HttpOnly`, `SameSite=Strict`, `Secure` when hosted), roles viewer / operator / approver | single sign-on with multi-factor authentication; named accounts; session revocation |
| Use control | approvals bound to the payload hash; the requester cannot approve; the copilot can only propose | per-site authorisation; break-glass procedure with review |
| Data integrity | hash-chained audit log per workspace (`audit.verify`) | write-once storage or an external timestamping service for the audit chain |
| Data confidentiality | workspace isolation; no secrets in the repository | encryption at rest; key management; data-retention policy |
| Restricted data flow | one origin for browser traffic; security headers; plant control not reachable from the internet (it does not exist) | network segmentation between Z2 and Z3 with a firewall or data diode; no inbound path to Z3 |
| Timely response to events | rate limits; request-size limit; audit entries | security monitoring, alerting and an incident-response plan |
| Resource availability | limits on runs, live sessions, uploads and copilot questions | redundancy for EMS and plant control; tested failover to local control |

The plant keeps running if the EMS is lost: in a real park, local controllers fall back to safe defaults and protection
acts independently of GridLens. GridLens never sits in the protection path.
