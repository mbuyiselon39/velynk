-- Optional TOTP MFA is enforced at the database boundary for accounts
-- that have a verified authenticator. Accounts without a verified factor
-- continue to use the normal authenticated RLS path.
create or replace function public.mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path = ''
as $mfa$
  select case
    when exists (
      select 1
      from auth.mfa_factors
      where user_id = auth.uid()
        and status = 'verified'
    )
    then coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    else true
  end;
$mfa$;

revoke all on function public.mfa_satisfied() from public, anon;
grant execute on function public.mfa_satisfied() to authenticated;

-- Apply once to an existing Supabase project after the base schema.
-- Safe to re-run; restrictive policies are replaced by stable names.
do $mfa_gate$
declare
  table_name text;
  private_tables text[] := array[
    'profiles', 'subscriptions', 'clients', 'invoices', 'invoice_items',
    'estimates', 'estimate_items', 'employees', 'time_entries',
    'attendance_records', 'payrolls', 'payroll_deductions', 'projects',
    'tasks', 'expenses', 'inventory_items', 'audit_logs', 'collaborators'
  ];
begin
  foreach table_name in array private_tables loop
    execute format('drop policy if exists %I on public.%I', 'mfa_gate_' || table_name, table_name);
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated using (public.mfa_satisfied()) with check (public.mfa_satisfied())',
      'mfa_gate_' || table_name,
      table_name
    );
  end loop;
end;
$mfa_gate$;
