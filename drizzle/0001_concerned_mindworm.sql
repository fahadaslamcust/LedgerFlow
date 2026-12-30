PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_expense_audit_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`expense_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`action` text NOT NULL,
	`from_status` text,
	`to_status` text,
	`note` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`expense_id`) REFERENCES `expenses`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_expense_audit_logs`("id", "expense_id", "actor_id", "action", "from_status", "to_status", "note", "created_at") SELECT "id", "expense_id", "actor_id", "action", "from_status", "to_status", "note", "created_at" FROM `expense_audit_logs`;--> statement-breakpoint
DROP TABLE `expense_audit_logs`;--> statement-breakpoint
ALTER TABLE `__new_expense_audit_logs` RENAME TO `expense_audit_logs`;--> statement-breakpoint
PRAGMA foreign_keys=ON;