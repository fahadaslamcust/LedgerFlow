## Bug #1: Hardcoded date fails the test lf-05
- **Context:** Input of an invalid date is rejected during expense creation
- **Symptom:** Test expects the input to fail but it passes
- **Hypotheses Tested:**
  1. The date in the 1st input of the test was of tommorow but today the date does not count as a future date
- **Root Cause:** Hardcoded tommorow date is valid today so the input passes the test
- **Fix:** Avoid a hardcoded future date 
- **Regression Test:** Used typescript's Date() to get the current date and added a day to it in tests/lf-05.test.ts
## Bug #2: Updated code fails the test lf-06
- **Context:** The submit expense route 
- **Symptom:** Test fails due to a database error
- **Hypotheses Tested:**
  1. The old endpoint only updated the status but the updated code of the endpoint adds a row to the audit logs table 
- **Root Cause:** The test created a mock database which had no audit logs table but the endpoint was giving data to that table hence the code changes broke the test
- **Fix:** Update the test in accordance with the endpoint
- **Regression Test:** Created the audit logs table in beforeAll in tests/lf-06.test.ts
## Bug #3: The test lf-13 fails
- **Context:** The approve expense route has response contains a Drizzle table which is not data which is audit
- **Symptom:** Conversion of the response typescript object to json fails since the audit is an sqlite table
- **Hypotheses Tested:**
  1. The route is passing expenseAuditLogs from schema.ts which is a table to the response
- **Root Cause:** ExpenseAuditLogs is an sqlite table object
- **Fix:** Remove it from the response
- **Regression Test:** expenseAuditLogs is checked from the mock database not from the response in tests/lf-13.test.ts