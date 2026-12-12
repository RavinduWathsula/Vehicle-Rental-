ALTER TABLE users
  ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL AFTER status;

CREATE INDEX idx_users_role_deleted_at ON users(role, deleted_at);
