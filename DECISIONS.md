## ADR-001: Storing cents as integer
- **Context:** Supporting currencies of expenses are USD and EUR have a subunit called cents
- **Options Considered:**  float vs. integer cents 
- **Decision:** Store all cents as INTEGER and format only at the UI boundary.
- **Trade-off:** Requires explicit conversion on input/CSV parsing, but eliminates floating-point rounding bugs like in typescript `0.1 + 0.2 !== 0.3` is true.