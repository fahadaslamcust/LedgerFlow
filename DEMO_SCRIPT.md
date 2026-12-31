## 1. Context & Architecture
Companies often struggle to manage employee expenses because manual submission, rejection, approval, and reimbursement processes can be slow and difficult to track. LedgerFlow solves this problem by providing a centralized system as a platform for internal enterprise expense management and approval with an audit history.

 ![LedgerFlow Architecture](./architecture.png)
 One of my key decisons is using a hosted database because the deployment is on Vercel which does not accept a local database 
## 	2. Live Happy Path
Employee logs in and clicks the new expense button and Enters the a valid amount (along with other details) and saves the draft the expense is created
## 3. Live "Break-It" Stress Test
### Edge Case 1: Zero amount
- **Action:** Enter amount=0 in the new expense drawer and click save draft  
- **Expected Result:** The error displays amount_cents must be greater than 0
### Edge Case 2: Whitespace-only strings
- **Action:** Press the space button in the vendor input field in the new expense drawer and click save draft 
- **Expected Result:** The error displays vendor must be at least 2 characters
### Edge Case 3: Invalid dates
- **Action:** Edit any expense and select a date older than 365 days and click save draft
- **Expected Result:** The error displays expense_date must be a valid calendar date it must not be in the future and must not be older than 365 days
## 4. Independent Problem-Solving & Trade-offs
The hardest problem was hardcoding a future date in the test lf-05 which expected to fail the root cause was that the date would be in the past when a day passed so the input did not output an error hence failing the test to fix it I used the Date function in typescript to get the current date and added one day to it using the getDate function then passed it as input updating the test. One thing I would like to improve is using a single date-range picker instead of two date pickers for filtering expenses if I had more time



