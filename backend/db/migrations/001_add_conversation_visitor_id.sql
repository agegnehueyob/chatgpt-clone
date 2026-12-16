-- Run once against the existing database.
-- Existing rows are preserved with NULL visitor_id and are no longer
-- visible to any newly established anonymous visitor.
ALTER TABLE conversations
    ADD COLUMN visitor_id VARCHAR(128) NULL AFTER id,
    ADD INDEX idx_conversations_visitor_id (visitor_id);
