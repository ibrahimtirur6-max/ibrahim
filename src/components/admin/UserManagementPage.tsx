import React, { useState } from 'react';
import { Edit3, ShieldCheck, Users } from 'lucide-react';
import { useInventory } from '../../context/InventoryContext';
import { formatFirestoreTimestamp, updateUserAccess } from '../../services/inventoryService';
import type { AppUser, UserRole, UserStatus } from '../../types/inventory';
import { Modal, StatusBadge } from '../ui/Primitives';

export function UserManagementPage() {
  const { users, locations, currentUser, addToast } = useInventory();
  const [editUser, setEditUser] = useState<AppUser | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('operator');
  const [department, setDepartment] = useState('');
  const [assignedBranchId, setAssignedBranchId] = useState('central');
  const [status, setStatus] = useState<UserStatus>('active');
  const [saving, setSaving] = useState(false);

  const isAdmin = currentUser?.role === 'admin';

  const openEdit = (u: AppUser) => {
    setEditUser(u);
    setDisplayName(u.displayName);
    setRole(u.role);
    setDepartment(u.department);
    setAssignedBranchId(u.assignedBranchId);
    setStatus(u.status);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setSaving(true);
    try {
      await updateUserAccess(editUser.uid, {
        displayName,
        role,
        department,
        assignedBranchId,
        status,
      });
      addToast({
        type: 'success',
        title: 'User Permissions Updated',
        description: `${displayName} set to ${role.toUpperCase()}.`,
      });
      setEditUser(null);
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        description: error instanceof Error ? error.message : 'Unable to update user access.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 animate-page-in">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#14243A]/8 text-[#14243A] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1E293B]">
              Enterprise User Access &amp; RBAC
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Manage authenticated IT operators, branch coordinators, managers, and administrators
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 text-xs text-[#64748B]">
          <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
          <span>{isAdmin ? 'Admin Permissions Active' : 'View-Only Access'}</span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-[#64748B]">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Assigned Location</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Last Updated</th>
                {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {users.map((u) => {
                const loc = locations.find((l) => l.id === u.assignedBranchId);
                return (
                  <tr key={u.uid} className="hover:bg-[#F5F7FB]">
                    <td className="py-3 px-4 font-semibold text-[#1E293B]">{u.displayName}</td>
                    <td className="py-3 px-4 font-mono text-[#64748B]">{u.email}</td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        variant={u.role === 'admin' ? 'info' : 'neutral'}
                        label={u.role.toUpperCase()}
                      />
                    </td>
                    <td className="py-3 px-4 text-[#64748B]">{u.department}</td>
                    <td className="py-3 px-4">{loc?.name || u.assignedBranchId}</td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        variant={u.status === 'active' ? 'success' : 'danger'}
                        label={u.status === 'active' ? 'Active' : 'Inactive'}
                      />
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#64748B]">
                      {formatFirestoreTimestamp(u.updatedAt)}
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="p-1.5 rounded-md text-[#64748B] hover:text-[#2563EB] hover:bg-[#2563EB]/10"
                          title="Edit User Role"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title={`Edit Access: ${editUser?.displayName || ''}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#1E293B] mb-1">Display Name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                <option value="admin">Admin (Full Control)</option>
                <option value="manager">Manager (Branches &amp; Stock)</option>
                <option value="operator">Operator (Stock IN/OUT/Transfer)</option>
                <option value="viewer">Viewer (Read-only Reports)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as UserStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">Department</label>
              <input
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1E293B] mb-1">
                Assigned Location
              </label>
              <select
                value={assignedBranchId}
                onChange={(e) => setAssignedBranchId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                <option value="central">Central Office</option>
                {Array.from({ length: 22 }, (_, i) => (
                  <option key={i + 1} value={`branch-${i + 1}`}>
                    Branch {i + 1}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditUser(null)}
              className="px-4 py-2 text-sm border border-slate-200 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Permissions'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
