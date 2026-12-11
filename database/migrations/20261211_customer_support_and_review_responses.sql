ALTER TABLE reviews
  ADD COLUMN admin_response TEXT DEFAULT NULL,
  ADD COLUMN responded_by INT DEFAULT NULL,
  ADD COLUMN responded_at DATETIME DEFAULT NULL,
  ADD CONSTRAINT fk_reviews_responded_by FOREIGN KEY (responded_by) REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE support_tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    booking_id INT DEFAULT NULL,
    subject VARCHAR(180) NOT NULL,
    category ENUM('booking', 'payment', 'vehicle', 'driver', 'other') NOT NULL DEFAULT 'other',
    priority ENUM('low', 'normal', 'high') NOT NULL DEFAULT 'normal',
    status ENUM('open', 'in_progress', 'waiting_customer', 'resolved') NOT NULL DEFAULT 'open',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
    INDEX idx_support_status_updated (status, updated_at),
    INDEX idx_support_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE support_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    sender_id INT NOT NULL,
    is_admin BOOLEAN NOT NULL DEFAULT FALSE,
    message TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_support_message_thread (ticket_id, created_at)
) ENGINE=InnoDB;
