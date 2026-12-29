## ADR-001: Storing cents as integer
- **Context:** The supporting currency of expenses i.e. USD have a subunit called cents
- **Options Considered:**  float vs. integer cents 
- **Decision:** Store all cents as INTEGER and format only at the UI boundary.
- **Trade-off:** Requires explicit conversion on input/CSV parsing, but eliminates floating-point rounding bugs like in typescript `0.1 + 0.2 !== 0.3` is true.
## ADR-002: Using a hosted database
- **Context:** The project would need an sqlite database but it has to be deployed on vercel which throws errors with a local database file.
- **Options Considered:**  local database vs. hosting platform
- **Decision:** Used turso 
- **Trade-off:** Data now persists across deployments, but the app depends on an external service. Database queries go over the network, which adds latency, and we have to manage an access token.
## ADR-003: Adding a GET endpoint for a database table
- **Context:** The Enterprise Engineering Assessment did not include an endpoint to read data from the expense_audit_logs table, but this data is needed for displaying the Audit drawer
- **Options Considered:** A separate GET endpoint vs. including this data in the response of an existing endpoint.
- **Decision:** Added `GET \api\expenses\[id]\audit` so the data can be requested only when it is needed.
- **Trade-off:** Existing responses stay small, but there is one more endpoint to secure and maintain.