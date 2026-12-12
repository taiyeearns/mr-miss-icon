-- Task 17 follow-up: explicit least-privilege SQL grants for service_role, authenticated, and anon.
-- Required when default schema privileges are not pre-assigned to custom roles.

grant usage on schema public to anon, authenticated, service_role;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

grant select, insert, update, delete on
  public.admin_profiles,
  public.award_categories,
  public.people,
  public.contestants,
  public.award_nominees
to authenticated;

grant select on public.vote_transactions, public.site_settings to authenticated;
grant update on public.site_settings to authenticated;
grant select, insert on public.vote_adjustments, public.audit_log to authenticated;

grant select on
  public.contestants,
  public.award_categories,
  public.award_nominees
to anon;

grant select on
  public.public_site_settings,
  public.public_contestants,
  public.public_award_nominees
to anon, authenticated;

grant execute on function
  public.current_admin_role(),
  public.is_active_admin(),
  public.can_edit_admin_data(),
  public.is_super_admin()
to anon, authenticated;
