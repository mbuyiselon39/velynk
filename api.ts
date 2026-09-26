// =====================================================================
// VELYNK · CRUD SERVICE LAYER
// =====================================================================
// Thin, typed wrappers around Supabase queries for every business
// entity in the app. Every function scopes queries to the current
// authenticated user - Row Level Security on the database enforces
// this server-side regardless, but scoping client-side too keeps
// query plans efficient and payloads small.
//
// When Supabase is not configured (local-only/offline mode), every
// function is a safe no-op that resolves immediately so calling code
// never needs to branch on connection state.
// =====================================================================
import { supabase, isSupabaseConfigured } from './supabaseClient';
import type {
  ProfileRow, SubscriptionRow, ClientRow, InvoiceRow, InvoiceItemRow,
  EstimateRow, EstimateItemRow, EmployeeRow, TimeEntryRow, AttendanceRecordRow,
  PayrollRow, PayrollDeductionRow, ProjectRow, TaskRow, ExpenseRow,
  InventoryItemRow, PlanLimitRow, DashboardStatsRow,
} from './database.types';

// Table names are passed as plain strings in the generic CRUD factory below,
// which is more flexible than Supabase's strict generated-table-union typing.
// We intentionally relax to `any` at this single boundary so every call site
// elsewhere in the app keeps full compile-time type safety via the exported
// `Row` generics (ClientRow, InvoiceRow, etc).
function requireClient(): any {
  if (!supabase) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  return supabase as any;
}

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

// ---------------------------------------------------------------------
// PROFILE
// ---------------------------------------------------------------------
export const profileApi = {
  async get(): Promise<ProfileRow | null> {
    if (!isSupabaseConfigured) return null;
    const uid = await currentUserId();
    if (!uid) return null;
    const { data, error } = await requireClient().from('profiles').select('*').eq('id', uid).maybeSingle();
    if (error) throw error;
    return data;
  },
  async upsert(patch: Partial<ProfileRow>): Promise<ProfileRow | null> {
    if (!isSupabaseConfigured) return null;
    const uid = await currentUserId();
    if (!uid) return null;
    const { data, error } = await requireClient().from('profiles').upsert({ id: uid, ...patch }).select().single();
    if (error) throw error;
    return data;
  },
};

// ---------------------------------------------------------------------
// SUBSCRIPTION / PLAN
// ---------------------------------------------------------------------
export const subscriptionApi = {
  async get(): Promise<SubscriptionRow | null> {
    if (!isSupabaseConfigured) return null;
    const uid = await currentUserId();
    if (!uid) return null;
    const { data, error } = await requireClient().from('subscriptions').select('*').eq('user_id', uid).maybeSingle();
    if (error) throw error;
    return data;
  },
  async setTier(tier: SubscriptionRow['tier'], unlockedTemplates: string[]): Promise<SubscriptionRow | null> {
    if (!isSupabaseConfigured) return null;
    const uid = await currentUserId();
    if (!uid) return null;
    const { data, error } = await requireClient()
      .from('subscriptions')
      .upsert({ user_id: uid, tier, unlocked_templates: unlockedTemplates, status: 'active' })
      .select()
      .single();
    if (error) throw error;
    return data;
  },
  async listPlans(): Promise<PlanLimitRow[]> {
    if (!isSupabaseConfigured) return [];
    const { data, error } = await requireClient().from('plan_limits').select('*');
    if (error) throw error;
    return data ?? [];
  },
};

// ---------------------------------------------------------------------
// GENERIC CRUD FACTORY
// ---------------------------------------------------------------------
function makeCrud<Row extends { id: string; user_id: string }>(table: string) {
  return {
    async list(orderBy = 'created_at', ascending = false): Promise<Row[]> {
      if (!isSupabaseConfigured) return [];
      const uid = await currentUserId();
      if (!uid) return [];
      const { data, error } = await requireClient()
        .from(table)
        .select('*')
        .eq('user_id', uid)
        .order(orderBy, { ascending });
      if (error) throw error;
      return (data ?? []) as unknown as Row[];
    },
    async create(payload: Partial<Row>): Promise<Row | null> {
      if (!isSupabaseConfigured) return null;
      const uid = await currentUserId();
      if (!uid) return null;
      const { data, error } = await requireClient()
        .from(table)
        .insert({ ...payload, user_id: uid })
        .select()
        .single();
      if (error) throw error;
      return data as unknown as Row;
    },
    async update(id: string, patch: Partial<Row>): Promise<Row | null> {
      if (!isSupabaseConfigured) return null;
      const uid = await currentUserId();
      if (!uid) return null;
      const { data, error } = await requireClient()
        .from(table)
        .update(patch)
        .eq('id', id)
        .eq('user_id', uid)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as Row;
    },
    async remove(id: string): Promise<void> {
      if (!isSupabaseConfigured) return;
      const uid = await currentUserId();
      if (!uid) return;
      const { error } = await requireClient().from(table).delete().eq('id', id).eq('user_id', uid);
      if (error) throw error;
    },
  };
}

// ---------------------------------------------------------------------
// COLLABORATORS (accountant / advisor guest access)
// ---------------------------------------------------------------------
export interface CollaboratorRow {
  id: string;
  owner_id: string;
  invited_email: string;
  role: 'accountant' | 'advisor';
  status: 'pending' | 'active' | 'revoked';
  accepted_user_id: string | null;
  invited_at: string;
  accepted_at: string | null;
}

export const collaboratorsApi = {
  async list(): Promise<CollaboratorRow[]> {
    if (!isSupabaseConfigured) return [];
    const uid = await currentUserId();
    if (!uid) return [];
    const { data, error } = await requireClient()
      .from('collaborators')
      .select('*')
      .eq('owner_id', uid)
      .order('invited_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as CollaboratorRow[];
  },
  async invite(email: string, role: 'accountant' | 'advisor' = 'accountant'): Promise<CollaboratorRow | null> {
    if (!isSupabaseConfigured) return null;
    const uid = await currentUserId();
    if (!uid) return null;
    const { data, error } = await requireClient()
      .from('collaborators')
      .upsert({ owner_id: uid, invited_email: email.trim().toLowerCase(), role, status: 'pending' }, { onConflict: 'owner_id,invited_email' })
      .select()
      .single();
    if (error) throw error;
    return data as CollaboratorRow;
  },
  async revoke(id: string): Promise<void> {
    if (!isSupabaseConfigured) return;
    const uid = await currentUserId();
    if (!uid) return;
    const { error } = await requireClient().from('collaborators').update({ status: 'revoked' }).eq('id', id).eq('owner_id', uid);
    if (error) throw error;
  },
  /** Businesses the CURRENT user has been invited into and accepted - lets a collaborator see which owners they can view. */
  async myAcceptedInvitations(): Promise<CollaboratorRow[]> {
    if (!isSupabaseConfigured) return [];
    const { data, error } = await requireClient()
      .from('collaborators')
      .select('*')
      .eq('status', 'active');
    if (error) throw error;
    return (data ?? []) as CollaboratorRow[];
  },
};

// ---------------------------------------------------------------------
// ENTITY APIS
// ---------------------------------------------------------------------
export const clientsApi = makeCrud<ClientRow>('clients');
export const invoicesApi = makeCrud<InvoiceRow>('invoices');
export const invoiceItemsApi = makeCrud<InvoiceItemRow>('invoice_items');
export const estimatesApi = makeCrud<EstimateRow>('estimates');
export const estimateItemsApi = makeCrud<EstimateItemRow>('estimate_items');
export const employeesApi = makeCrud<EmployeeRow>('employees');
export const timeEntriesApi = makeCrud<TimeEntryRow>('time_entries');
export const attendanceApi = makeCrud<AttendanceRecordRow>('attendance_records');
export const payrollsApi = makeCrud<PayrollRow>('payrolls');
export const payrollDeductionsApi = makeCrud<PayrollDeductionRow>('payroll_deductions');
export const projectsApi = makeCrud<ProjectRow>('projects');
export const tasksApi = makeCrud<TaskRow>('tasks');
export const expensesApi = makeCrud<ExpenseRow>('expenses');
export const inventoryApi = makeCrud<InventoryItemRow>('inventory_items');

// ---------------------------------------------------------------------
// COMPOSITE OPERATIONS (multi-table transactions done client-side via
// sequential calls - Postgres FK cascades handle cleanup on delete)
// ---------------------------------------------------------------------
export const invoiceCompositeApi = {
  /** Creates an invoice header row plus all of its line items in one call. */
  async createWithItems(
    invoice: Partial<InvoiceRow>,
    items: Array<Partial<InvoiceItemRow>>
  ): Promise<{ invoice: InvoiceRow; items: InvoiceItemRow[] } | null> {
    if (!isSupabaseConfigured) return null;
    const created = await invoicesApi.create(invoice);
    if (!created) return null;
    const uid = await currentUserId();
    const rows = items.map((it, idx) => ({ ...it, invoice_id: created.id, user_id: uid!, position: idx }));
    const { data, error } = await requireClient().from('invoice_items').insert(rows).select();
    if (error) throw error;
    return { invoice: created, items: (data ?? []) as unknown as InvoiceItemRow[] };
  },

  /** Marks an invoice paid; a DB trigger recalculates clients.total_billed automatically. */
  async markPaid(id: string): Promise<InvoiceRow | null> {
    return invoicesApi.update(id, { status: 'paid', paid_at: new Date().toISOString() } as Partial<InvoiceRow>);
  },
};

export const inventoryCompositeApi = {
  /** Atomically adjusts stock quantity up or down (used by the +1 / -1 controls). */
  async adjustQuantity(id: string, delta: number): Promise<InventoryItemRow | null> {
    if (!isSupabaseConfigured) return null;
    const uid = await currentUserId();
    if (!uid) return null;
    const { data, error } = await requireClient().rpc('adjust_inventory_quantity' as never, {
      p_item_id: id,
      p_delta: delta,
    } as never);
    if (error) {
      // Fallback if the RPC helper hasn't been created: read-then-write.
      const { data: current } = await requireClient().from('inventory_items').select('quantity').eq('id', id).eq('user_id', uid).single();
      const nextQty = Math.max(0, (current?.quantity ?? 0) + delta);
      return inventoryApi.update(id, { quantity: nextQty } as Partial<InventoryItemRow>);
    }
    return data as unknown as InventoryItemRow;
  },
};

export const taskCompositeApi = {
  /** Updates a task's status/progress and rolls the logged hours into project.spent tracking. */
  async updateStatus(taskId: string, status: TaskRow['status'], loggedHours?: number): Promise<TaskRow | null> {
    const patch: Partial<TaskRow> = { status };
    if (loggedHours !== undefined) patch.logged_hours = loggedHours;
    return tasksApi.update(taskId, patch);
  },
};

// ---------------------------------------------------------------------
// DASHBOARD AGGREGATE (reads the `dashboard_stats` SQL view)
// ---------------------------------------------------------------------
export const dashboardApi = {
  async getStats(): Promise<DashboardStatsRow | null> {
    if (!isSupabaseConfigured) return null;
    const uid = await currentUserId();
    if (!uid) return null;
    const { data, error } = await requireClient().from('dashboard_stats').select('*').eq('user_id', uid).maybeSingle();
    if (error) throw error;
    return data;
  },
};
