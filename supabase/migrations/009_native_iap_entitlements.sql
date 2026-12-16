-- 008_native_iap_entitlements.sql
-- Extends public.host_entitlements for Apple App Store & Google Play (RevenueCat) IAP tracking.

alter table public.host_entitlements
  add column if not exists external_transaction_id text,
  add column if not exists store_product_id text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'host_entitlements_external_tx_key'
  ) then
    alter table public.host_entitlements
      add constraint host_entitlements_external_tx_key unique (external_transaction_id);
  end if;
end $$;

create index if not exists idx_host_entitlements_user_status
  on public.host_entitlements(user_id, status, expires_at);
