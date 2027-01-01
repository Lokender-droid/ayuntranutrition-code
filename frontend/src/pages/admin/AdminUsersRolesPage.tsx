import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckSquare,
  Edit3,
  KeyRound,
  Lock,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiRequest, formatApiError } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import type { CapabilityItem, RoleRecord, User } from '../../types/commerce';

type ActiveTab = 'users' | 'roles';

function toRoleSlug(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export const AdminUsersRolesPage: React.FC = () => {
  const qc = useQueryClient();
  const { user: currentUser, refreshUser } = useAuth();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<ActiveTab>('users');
  const [search, setSearch] = useState('');

  // Create user modal / form state
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  // Edit user modal state
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [editUserRole, setEditUserRole] = useState('');
  const [editUserPassword, setEditUserPassword] = useState('');
  const [savingUser, setSavingUser] = useState(false);

  // Delete confirmations
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [deletingRole, setDeletingRole] = useState<RoleRecord | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);

  // Create/Edit Role modal state
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleRecord | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleSlug, setRoleSlug] = useState('');
  const [roleSlugTouched, setRoleSlugTouched] = useState(false);
  const [roleDesc, setRoleDesc] = useState('');
  const [roleCaps, setRoleCaps] = useState<string[]>([]);
  const [savingRole, setSavingRole] = useState(false);

  const {
    data: users = [],
    isLoading: usersLoading,
    isError: usersError,
    error: usersErrObj,
  } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => (await apiRequest<User[]>('/admin/users')).data,
  });

  const {
    data: roles = [],
    isLoading: rolesLoading,
    isError: rolesError,
    error: rolesErrObj,
  } = useQuery({
    queryKey: ['admin-roles'],
    queryFn: async () => (await apiRequest<RoleRecord[]>('/admin/roles')).data,
  });

  const { data: capabilities = [] } = useQuery({
    queryKey: ['admin-capabilities'],
    queryFn: async () => (await apiRequest<CapabilityItem[]>('/admin/capabilities')).data,
    staleTime: 60_000,
  });

  const groupedCapabilities = useMemo(() => {
    const groups = new Map<string, CapabilityItem[]>();
    for (const cap of capabilities) {
      const list = groups.get(cap.group) || [];
      list.push(cap);
      groups.set(cap.group, list);
    }
    return Array.from(groups.entries());
  }, [capabilities]);

  const superAdminCount = useMemo(
    () => users.filter((u) => u.role === 'ayuntra_super_admin').length,
    [users],
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.role_name || u.role).toLowerCase().includes(q),
    );
  }, [users, search]);

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.slug.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q),
    );
  }, [roles, search]);

  const invalidateAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['admin-users'] }),
      qc.invalidateQueries({ queryKey: ['admin-roles'] }),
    ]);
  };

  const openCreateUser = () => {
    setNewUserName('');
    setNewUserEmail('');
    setNewUserPhone('');
    setNewUserPassword('');
    const firstCustom = roles.find((r) => !r.is_system);
    setNewUserRole(firstCustom?.slug || roles[0]?.slug || 'customer');
    setCreateUserOpen(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingUser) return;
    if (newUserPassword.length < 8) {
      pushToast('Password must be at least 8 characters.', 'error');
      return;
    }
    setCreatingUser(true);
    try {
      await apiRequest('/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          name: newUserName.trim(),
          email: newUserEmail.trim(),
          phone: newUserPhone.trim(),
          password: newUserPassword,
          role: newUserRole,
        }),
      });
      setCreateUserOpen(false);
      await invalidateAll();
      pushToast('User created and role assigned.');
    } catch (err) {
      pushToast(formatApiError(err, 'Could not create user'), 'error');
    } finally {
      setCreatingUser(false);
    }
  };

  const openEditUser = (u: User) => {
    setEditingUser(u);
    setEditUserName(u.name);
    setEditUserPhone(u.phone || '');
    setEditUserRole(u.role);
    setEditUserPassword('');
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || savingUser) return;
    if (editUserPassword && editUserPassword.length < 8) {
      pushToast('New password must be at least 8 characters.', 'error');
      return;
    }
    setSavingUser(true);
    try {
      const payload: Record<string, string> = {
        name: editUserName.trim(),
        phone: editUserPhone.trim(),
        role: editUserRole,
      };
      if (editUserPassword.trim()) payload.password = editUserPassword;
      await apiRequest(`/admin/users/${editingUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setEditingUser(null);
      await invalidateAll();
      if (editingUser.id === currentUser?.id) {
        await refreshUser();
      }
      pushToast('User updated successfully.');
    } catch (err) {
      pushToast(formatApiError(err, 'Could not update user'), 'error');
    } finally {
      setSavingUser(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deletingUser || busyDelete) return;
    setBusyDelete(true);
    try {
      await apiRequest(`/admin/users/${deletingUser.id}`, { method: 'DELETE' });
      setDeletingUser(null);
      await invalidateAll();
      pushToast('User removed.');
    } catch (err) {
      pushToast(formatApiError(err, 'Could not delete user'), 'error');
    } finally {
      setBusyDelete(false);
    }
  };

  const openCreateRole = () => {
    setEditingRole(null);
    setRoleName('');
    setRoleSlug('');
    setRoleSlugTouched(false);
    setRoleDesc('');
    setRoleCaps(['ayuntra_access_admin']);
    setRoleModalOpen(true);
  };

  const openEditRole = (r: RoleRecord) => {
    setEditingRole(r);
    setRoleName(r.name);
    setRoleSlug(r.slug);
    setRoleSlugTouched(true);
    setRoleDesc(r.description || '');
    setRoleCaps([...r.capabilities]);
    setRoleModalOpen(true);
  };

  const toggleCapability = (capKey: string) => {
    setRoleCaps((prev) =>
      prev.includes(capKey) ? prev.filter((k) => k !== capKey) : [...prev, capKey],
    );
  };

  const toggleGroupCapabilities = (items: CapabilityItem[]) => {
    const keys = items.map((i) => i.key);
    const allSelected = keys.every((k) => roleCaps.includes(k));
    if (allSelected) {
      setRoleCaps((prev) => prev.filter((k) => !keys.includes(k)));
    } else {
      setRoleCaps((prev) => Array.from(new Set([...prev, ...keys])));
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRole) return;
    setSavingRole(true);
    try {
      if (editingRole) {
        const payload: Record<string, unknown> = {
          name: roleName.trim(),
          description: roleDesc.trim(),
        };
        if (!editingRole.is_system) {
          payload.capabilities = roleCaps;
        }
        await apiRequest(`/admin/roles/${editingRole.slug}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        pushToast(`Role "${roleName.trim()}" updated.`);
      } else {
        await apiRequest('/admin/roles', {
          method: 'POST',
          body: JSON.stringify({
            name: roleName.trim(),
            slug: toRoleSlug(roleSlug || roleName),
            description: roleDesc.trim(),
            capabilities: roleCaps,
          }),
        });
        pushToast(`Role "${roleName.trim()}" created.`);
      }
      setRoleModalOpen(false);
      await invalidateAll();
      await refreshUser();
    } catch (err) {
      pushToast(formatApiError(err, 'Could not save role'), 'error');
    } finally {
      setSavingRole(false);
    }
  };

  const handleConfirmDeleteRole = async () => {
    if (!deletingRole || busyDelete) return;
    setBusyDelete(true);
    try {
      await apiRequest(`/admin/roles/${deletingRole.slug}`, { method: 'DELETE' });
      setDeletingRole(null);
      await invalidateAll();
      pushToast('Custom role deleted.');
    } catch (err) {
      pushToast(formatApiError(err, 'Could not delete role'), 'error');
    } finally {
      setBusyDelete(false);
    }
  };

  const customRolesCount = roles.filter((r) => !r.is_system).length;
  const isProtectedRoleCaps = Boolean(editingRole?.is_system);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F241D]">
            Users &amp; Custom Roles
          </h1>
          <p className="text-sm text-[#4D5E57] mt-1">
            Create your own roles with exact permissions, then add staff accounts and assign roles dynamically.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openCreateRole}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-[#0F241D] bg-white px-4 text-xs sm:text-sm font-bold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer transition-colors"
          >
            <Shield className="h-4 w-4" /> Create Role
          </button>
          <button
            type="button"
            onClick={openCreateUser}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-[#0F241D] px-5 text-xs sm:text-sm font-bold text-white hover:bg-[#18352B] cursor-pointer transition-colors"
          >
            <UserPlus className="h-4 w-4" /> Add User
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#EFE7D8] text-[#0F241D] flex items-center justify-center shrink-0">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#4D5E57]">Total Accounts</div>
            <div className="font-display text-2xl font-bold text-[#0F241D]">{users.length}</div>
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#E8F3EE] text-[#0F241D] flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#4D5E57]">Custom Roles</div>
            <div className="font-display text-2xl font-bold text-[#0F241D]">{customRolesCount}</div>
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2D8C4] bg-white p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#FBF1DF] text-[#9F5B2A] flex items-center justify-center shrink-0">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#4D5E57]">Protected System Roles</div>
            <div className="font-display text-2xl font-bold text-[#0F241D]">
              {roles.filter((r) => r.is_system).length}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2D8C4] pb-3">
        <div className="inline-flex rounded-full bg-[#EFE7D8] p-1 w-fit">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`min-h-[38px] rounded-full px-4 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              tab === 'users' ? 'bg-[#0F241D] text-white' : 'text-[#0F241D] hover:bg-white/60'
            }`}
          >
            Users ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('roles')}
            className={`min-h-[38px] rounded-full px-4 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              tab === 'roles' ? 'bg-[#0F241D] text-white' : 'text-[#0F241D] hover:bg-white/60'
            }`}
          >
            Roles &amp; Permissions ({roles.length})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-[#4D5E57] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === 'users' ? 'Search users...' : 'Search roles...'}
            aria-label={tab === 'users' ? 'Search users' : 'Search roles'}
            className="w-full min-h-[40px] rounded-full border border-[#D4CBB8] bg-white pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#C9933B]"
          />
        </div>
      </div>

      {/* USERS TAB */}
      {tab === 'users' && (
        <div className="space-y-3">
          {usersLoading ? (
            <div className="rounded-2xl border border-[#E2D8C4] bg-white p-8 text-center text-sm text-[#4D5E57]">
              Loading users...
            </div>
          ) : usersError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
              {formatApiError(usersErrObj, 'Failed to load users.')}
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="rounded-2xl border border-[#E2D8C4] bg-white p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-[#0F241D]">No users match your search.</p>
              <button
                type="button"
                onClick={openCreateUser}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0F241D] px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add User
              </button>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block rounded-2xl border border-[#E2D8C4] bg-white overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FBF9F5] border-b border-[#E2D8C4] text-[11px] uppercase tracking-wider text-[#4D5E57]">
                      <th className="py-3.5 px-4 font-bold">User</th>
                      <th className="py-3.5 px-4 font-bold">Phone</th>
                      <th className="py-3.5 px-4 font-bold">Assigned Role</th>
                      <th className="py-3.5 px-4 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7D8] text-sm">
                    {filteredUsers.map((u) => {
                      const isSelf = u.id === currentUser?.id;
                      const isLastSuper = u.role === 'ayuntra_super_admin' && superAdminCount <= 1;
                      const deleteDisabled = isSelf || isLastSuper;
                      return (
                        <tr key={u.id} className="hover:bg-[#FBF9F5]/60">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-[#0F241D] flex items-center gap-2">
                              {u.name}
                              {isSelf && <Badge tone="forest">You</Badge>}
                            </div>
                            <div className="text-xs text-[#4D5E57]">{u.email}</div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#4D5E57]">{u.phone || '—'}</td>
                          <td className="py-3.5 px-4">
                            <Badge tone={u.role === 'ayuntra_super_admin' ? 'gold' : u.role === 'customer' ? 'sand' : 'success'}>
                              {u.role_name || u.role}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openEditUser(u)}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#D4CBB8] bg-white px-3 text-xs font-semibold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" /> Edit
                              </button>
                              <button
                                type="button"
                                disabled={deleteDisabled}
                                title={
                                  isSelf
                                    ? 'You cannot delete your own account'
                                    : isLastSuper
                                      ? 'Last Super Admin cannot be deleted'
                                      : 'Delete user'
                                }
                                onClick={() => setDeletingUser(u)}
                                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                aria-label={`Delete ${u.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden space-y-3">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  const isLastSuper = u.role === 'ayuntra_super_admin' && superAdminCount <= 1;
                  return (
                    <div key={u.id} className="rounded-2xl border border-[#E2D8C4] bg-white p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-bold text-[#0F241D] flex flex-wrap items-center gap-1.5">
                            <span className="truncate">{u.name}</span>
                            {isSelf && <Badge tone="forest">You</Badge>}
                          </div>
                          <div className="text-xs text-[#4D5E57] break-all">{u.email}</div>
                          {u.phone && <div className="text-xs text-[#4D5E57] mt-0.5">{u.phone}</div>}
                        </div>
                        <Badge tone={u.role === 'ayuntra_super_admin' ? 'gold' : u.role === 'customer' ? 'sand' : 'success'}>
                          {u.role_name || u.role}
                        </Badge>
                      </div>
                      <div className="flex gap-2 pt-1 border-t border-[#EFE7D8]">
                        <button
                          type="button"
                          onClick={() => openEditUser(u)}
                          className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-full border border-[#D4CBB8] text-xs font-bold text-[#0F241D] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit / Reassign
                        </button>
                        <button
                          type="button"
                          disabled={isSelf || isLastSuper}
                          onClick={() => setDeletingUser(u)}
                          className="min-h-[40px] px-4 inline-flex items-center justify-center gap-1.5 rounded-full border border-red-200 text-xs font-bold text-red-700 disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ROLES TAB */}
      {tab === 'roles' && (
        <div className="space-y-4">
          {customRolesCount === 0 && !rolesLoading && (
            <div className="rounded-2xl border border-dashed border-[#C9933B] bg-[#FBF6EC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm text-[#0F241D]">
                <strong>No custom roles yet.</strong> Only protected system roles (<span className="font-mono text-xs">Super Admin</span> &amp; <span className="font-mono text-xs">Customer</span>) exist right now. Create your own roles like <em>Order Desk</em>, <em>Content Editor</em>, or <em>Warehouse Lead</em>.
              </div>
              <button
                type="button"
                onClick={openCreateRole}
                className="shrink-0 min-h-[40px] rounded-full bg-[#0F241D] px-4 text-xs font-bold text-white cursor-pointer"
              >
                + Create First Role
              </button>
            </div>
          )}

          {rolesLoading ? (
            <div className="rounded-2xl border border-[#E2D8C4] bg-white p-8 text-center text-sm text-[#4D5E57]">
              Loading roles...
            </div>
          ) : rolesError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
              {formatApiError(rolesErrObj, 'Failed to load roles.')}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredRoles.map((r) => (
                <div key={r.slug} className="rounded-2xl border border-[#E2D8C4] bg-white p-5 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-lg font-bold text-[#0F241D]">{r.name}</h3>
                        {r.is_system ? (
                          <Badge tone="gold">System</Badge>
                        ) : (
                          <Badge tone="success">Custom</Badge>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-[#4D5E57] mt-0.5">{r.slug}</div>
                      {r.description && (
                        <p className="text-xs text-[#4D5E57] mt-1.5 leading-relaxed">{r.description}</p>
                      )}
                    </div>
                    <div className="shrink-0 rounded-xl bg-[#FBF9F5] border border-[#E2D8C4] px-3 py-1.5 text-center">
                      <div className="font-display text-lg font-bold leading-none text-[#0F241D]">{r.user_count}</div>
                      <div className="text-[10px] font-semibold text-[#4D5E57] mt-0.5">
                        {r.user_count === 1 ? 'user' : 'users'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {r.capabilities.length === 0 ? (
                      <span className="text-xs italic text-[#4D5E57]">Storefront only (no admin access)</span>
                    ) : (
                      r.capabilities.map((capKey) => {
                        const meta = capabilities.find((c) => c.key === capKey);
                        return (
                          <span
                            key={capKey}
                            className="rounded-full bg-[#EFE7D8] px-2.5 py-1 text-[11px] font-semibold text-[#0F241D]"
                          >
                            {meta?.label || capKey}
                          </span>
                        );
                      })
                    )}
                  </div>

                  <div className="mt-auto pt-3 border-t border-[#EFE7D8] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditRole(r)}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#D4CBB8] bg-white px-4 text-xs font-bold text-[#0F241D] hover:bg-[#EFE7D8] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> {r.is_system ? 'Edit Details' : 'Edit Permissions'}
                    </button>
                    {!r.is_system && (
                      <button
                        type="button"
                        disabled={r.user_count > 0}
                        title={r.user_count > 0 ? 'Reassign users before deleting this role' : 'Delete custom role'}
                        onClick={() => setDeletingRole(r)}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-red-200 px-4 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CREATE USER MODAL */}
      <Modal open={createUserOpen} onClose={() => setCreateUserOpen(false)} title="Create User & Assign Role">
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#0F241D] mb-1">Full Name *</label>
            <input
              required
              minLength={2}
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              placeholder="e.g. Priya Verma"
              className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#0F241D] mb-1">Email *</label>
              <input
                type="email"
                required
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="priya@ayuntranutrition.com"
                className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F241D] mb-1">Phone</label>
              <input
                value={newUserPhone}
                onChange={(e) => setNewUserPhone(e.target.value)}
                placeholder="+91 98XXXXXX10"
                className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0F241D] mb-1">Initial Password (min 8 chars) *</label>
            <input
              type="password"
              required
              minLength={8}
              value={newUserPassword}
              onChange={(e) => setNewUserPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0F241D] mb-1">Assign Role *</label>
            <select
              required
              value={newUserRole}
              onChange={(e) => setNewUserRole(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-sm"
            >
              {roles.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.name} {r.is_system ? '(System)' : '(Custom)'}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateUserOpen(false)}
              className="min-h-[42px] rounded-full border border-[#D4CBB8] px-5 text-xs font-bold text-[#0F241D] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingUser}
              className="min-h-[42px] rounded-full bg-[#0F241D] px-6 text-xs font-bold text-white hover:bg-[#18352B] disabled:opacity-60 cursor-pointer"
            >
              {creatingUser ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      {/* EDIT USER MODAL */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`Edit User — ${editingUser?.email || ''}`}
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#0F241D] mb-1">Full Name *</label>
            <input
              required
              minLength={2}
              value={editUserName}
              onChange={(e) => setEditUserName(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0F241D] mb-1">Phone</label>
            <input
              value={editUserPhone}
              onChange={(e) => setEditUserPhone(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0F241D] mb-1">Assigned Role *</label>
            <select
              required
              value={editUserRole}
              onChange={(e) => setEditUserRole(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-sm"
            >
              {roles.map((r) => (
                <option key={r.slug} value={r.slug}>
                  {r.name} {r.is_system ? '(System)' : '(Custom)'}
                </option>
              ))}
            </select>
            {editingUser?.role === 'ayuntra_super_admin' && superAdminCount <= 1 && (
              <p className="text-[11px] text-[#9F5B2A] mt-1">
                This is the last Super Admin. Backend prevents demotion to avoid lockout.
              </p>
            )}
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#0F241D] mb-1">
              <KeyRound className="h-3.5 w-3.5" /> Reset Password (optional)
            </label>
            <input
              type="password"
              minLength={8}
              value={editUserPassword}
              onChange={(e) => setEditUserPassword(e.target.value)}
              placeholder="Leave blank to keep current password"
              className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="min-h-[42px] rounded-full border border-[#D4CBB8] px-5 text-xs font-bold text-[#0F241D] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingUser}
              className="min-h-[42px] rounded-full bg-[#0F241D] px-6 text-xs font-bold text-white hover:bg-[#18352B] disabled:opacity-60 cursor-pointer"
            >
              {savingUser ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CREATE / EDIT ROLE MODAL */}
      <Modal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title={editingRole ? `Edit Role — ${editingRole.name}` : 'Create Custom Role'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveRole} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#0F241D] mb-1">Role Name *</label>
              <input
                required
                minLength={2}
                value={roleName}
                onChange={(e) => {
                  const val = e.target.value;
                  setRoleName(val);
                  if (!editingRole && !roleSlugTouched) {
                    setRoleSlug(toRoleSlug(val));
                  }
                }}
                placeholder="e.g. Order Manager"
                className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0F241D] mb-1">Role Key (slug)</label>
              <input
                required
                disabled={Boolean(editingRole)}
                value={roleSlug}
                onChange={(e) => {
                  setRoleSlugTouched(true);
                  setRoleSlug(toRoleSlug(e.target.value));
                }}
                placeholder="order_manager"
                className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-sm font-mono disabled:bg-[#EFE7D8]/60 disabled:text-[#4D5E57]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F241D] mb-1">Description</label>
            <input
              value={roleDesc}
              onChange={(e) => setRoleDesc(e.target.value)}
              placeholder="What can members of this role manage?"
              className="w-full min-h-[42px] rounded-xl border border-[#D4CBB8] bg-white px-3 text-sm"
            />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#0F241D] flex items-center gap-1.5">
                <CheckSquare className="h-4 w-4 text-[#9F5B2A]" /> Permissions ({roleCaps.length}/{capabilities.length})
              </div>
              {!isProtectedRoleCaps && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRoleCaps(capabilities.map((c) => c.key))}
                    className="text-xs font-bold text-[#0F241D] underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoleCaps([])}
                    className="text-xs font-semibold text-[#4D5E57] underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {isProtectedRoleCaps && (
              <div className="rounded-xl bg-[#FBF1DF] border border-[#E6CDA0] px-3.5 py-2.5 text-xs text-[#7D471D]">
                System role permissions are protected on the backend so admin access can never be accidentally locked out.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[340px] overflow-y-auto pr-1">
              {groupedCapabilities.map(([group, items]) => {
                const allInGroup = items.every((i) => roleCaps.includes(i.key));
                return (
                  <div key={group} className="rounded-xl border border-[#E2D8C4] bg-white p-3 space-y-2">
                    <div className="flex items-center justify-between border-b border-[#EFE7D8] pb-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#9F5B2A]">{group}</span>
                      {!isProtectedRoleCaps && (
                        <button
                          type="button"
                          onClick={() => toggleGroupCapabilities(items)}
                          className="text-[11px] font-semibold text-[#0F241D] hover:underline cursor-pointer"
                        >
                          {allInGroup ? 'None' : 'All'}
                        </button>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      {items.map((cap) => {
                        const checked = roleCaps.includes(cap.key);
                        return (
                          <label
                            key={cap.key}
                            className={`flex items-start gap-2.5 text-xs rounded-lg p-1.5 ${
                              isProtectedRoleCaps ? 'opacity-75 cursor-default' : 'hover:bg-[#FBF9F5] cursor-pointer'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isProtectedRoleCaps}
                              onChange={() => toggleCapability(cap.key)}
                              className="mt-0.5 h-4 w-4 accent-[#0F241D]"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-[#0F241D]">{cap.label}</div>
                              <div className="font-mono text-[10px] text-[#4D5E57] truncate">{cap.key}</div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRoleModalOpen(false)}
              className="min-h-[42px] rounded-full border border-[#D4CBB8] px-5 text-xs font-bold text-[#0F241D] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRole}
              className="min-h-[42px] rounded-full bg-[#0F241D] px-6 text-xs font-bold text-white hover:bg-[#18352B] disabled:opacity-60 cursor-pointer"
            >
              {savingRole ? 'Saving...' : editingRole ? 'Save Role' : 'Create Role'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CONFIRM DELETE USER */}
      <Modal
        open={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        title="Delete User Account?"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#4D5E57]">
            Are you sure you want to permanently remove <strong>{deletingUser?.name}</strong> ({deletingUser?.email})? They will immediately lose access.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeletingUser(null)}
              className="min-h-[40px] rounded-full border border-[#D4CBB8] px-4 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyDelete}
              onClick={handleConfirmDeleteUser}
              className="min-h-[40px] rounded-full bg-red-700 px-5 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-60 cursor-pointer"
            >
              {busyDelete ? 'Deleting...' : 'Delete User'}
            </button>
          </div>
        </div>
      </Modal>

      {/* CONFIRM DELETE ROLE */}
      <Modal
        open={Boolean(deletingRole)}
        onClose={() => setDeletingRole(null)}
        title="Delete Custom Role?"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#4D5E57]">
            Permanently delete custom role <strong>{deletingRole?.name}</strong> (<span className="font-mono text-xs">{deletingRole?.slug}</span>)?
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeletingRole(null)}
              className="min-h-[40px] rounded-full border border-[#D4CBB8] px-4 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyDelete}
              onClick={handleConfirmDeleteRole}
              className="min-h-[40px] rounded-full bg-red-700 px-5 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-60 cursor-pointer"
            >
              {busyDelete ? 'Deleting...' : 'Delete Role'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
