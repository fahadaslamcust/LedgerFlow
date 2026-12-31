## Getting Started
First, run the development server:
```bash
pnpm dev
```
Open [http://localhost:3000/login](http://localhost:3000/login) in your browser.
## Environment Variables
Create a `.env` file in the project root. Your file should have these values:
```env
TURSO_DATABASE_URL="your_url"
TURSO_AUTH_TOKEN="your_token"
SESSION_SECRET=your_secret
```
## Seeded Test Accounts
The following test accounts are seeded:
| Email |	Role  | Department |
|------|-------|----------|
| ali.employee@acme.io | 	EMPLOYEE| Engineering |
| sara.employee@acme.io | EMPLOYEE | 	Marketing |
| omar.manager@acme.io | MANAGER | Engineering |
|nadia.finance@acme.io|FINANCE|	Finance|
## Running the Test Suite
Run the automated tests:
```bash
pnpm test
```



