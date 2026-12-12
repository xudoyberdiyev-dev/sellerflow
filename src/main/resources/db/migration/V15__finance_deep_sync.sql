-- M-3: Uzum moliya — oyiga bir marta 90 kunlik «chuqur» qayta o'qish (35 kundan eski qatorlar statusi:
-- kechikkan qaytarish, PROCESSING → TO_WITHDRAW). Mavjud ulanishlarda birinchi sinxron 90 kunni allaqachon o'qigan.
ALTER TABLE marketplace_connections
    ADD COLUMN finance_deep_synced_at TIMESTAMPTZ;

UPDATE marketplace_connections SET finance_deep_synced_at = finance_synced_at WHERE finance_synced_at IS NOT NULL;
