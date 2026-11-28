-- Allow guest (unauthenticated) checkout by making orders.user_id nullable.
-- Existing orders retain their user_id; the FK constraint remains so a non-null
-- value must still reference a valid user. Guest orders simply have user_id = NULL.
ALTER TABLE public.orders ALTER COLUMN user_id DROP NOT NULL;
