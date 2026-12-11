CREATE TABLE refunds (
    id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id INT NOT NULL,
    payment_id INT DEFAULT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    refund_method ENUM('credit_card', 'debit_card', 'paypal', 'cash', 'bank_transfer') NOT NULL,
    transaction_reference VARCHAR(100),
    reason VARCHAR(500) NOT NULL,
    refunded_by INT DEFAULT NULL,
    refunded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE RESTRICT,
    FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL,
    FOREIGN KEY (refunded_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_refunds_booking_id (booking_id),
    INDEX idx_refunds_refunded_at (refunded_at)
) ENGINE=InnoDB;
