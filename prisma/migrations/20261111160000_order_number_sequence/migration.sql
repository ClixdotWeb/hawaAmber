-- Atomic, gap-tolerant sequence for human-readable order numbers (HA1001, HA1002, ...)
CREATE SEQUENCE IF NOT EXISTS "order_number_seq" START WITH 1001 INCREMENT BY 1;
