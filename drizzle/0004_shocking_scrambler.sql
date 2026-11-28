CREATE TABLE `semantic_vectors` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`source_type` text NOT NULL,
	`source_id` text NOT NULL,
	`dimensions` integer NOT NULL,
	`vector_json` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_semantic_vectors_user_type` ON `semantic_vectors` (`user_id`,`source_type`);--> statement-breakpoint
CREATE INDEX `idx_semantic_vectors_source` ON `semantic_vectors` (`source_type`,`source_id`);