import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { logActivity } from '@/services/activityService';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Pagination } from '@/components/ui/Pagination';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { formatDate, exportToCSV } from '@/utils/helpers';
import type { UserProfile } from '@/types';
import { Search, Download, Edit2, Users, UserCheck, UserX, Shield } from 'lucide-react';
import toast from 'react-hot-toast';

const PAGE_SIZE = 10;
const roleOptions = [
  { value: '', label: 'All Roles' },
  { value: 'admin', label: 'Admin' },
  { value: 'manager', label: 'Manager' },
  { value: 'employee', label: 'Employee' },
  { value: 'customer', label: 'Customer' },
];

const roleOptionsForEdit = roleOptions.slice(1);

export default function AdminUsers() {
  const { profile } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editUser, setEditUser] = useState<UserProfile | null>(null);
  const [toggleUserId, setToggleUserId] = useState<string | null>(null);
  const [toggleAction, setToggleAction] = useState<'activate' | 'deactivate'>('deactivate');
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    full_name: '',
    role: 'employee',
    phone: '',
  });

  const fetchUsers = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError('');
    try {
      let query = supabase
        .from('user_profiles')
        .select('*', { count: 'exact' });

      if (roleFilter) query = query.eq('role', roleFilter);

      const { data, count, error: fetchError } = await query
        .order('created_at', { ascending: false })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

      if (fetchError) throw fetchError;
      setUsers(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      setError('Failed to load users');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [profile, page, roleFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const openEdit = (user: UserProfile) => {
    setEditUser(user);
    setFormData({
      full_name: user.full_name,
      role: user.role,
      phone: user.phone || '',
    });
    setEditModalOpen(true);
  };

  const handleSave = async () => {
    if (!profile || !editUser) return;
    if (!formData.full_name) {
      toast.error('Name is required');
      return;
    }
    setSaving(true);
    try {
      const { error: updateError } = await supabase.from('user_profiles').update({
        full_name: formData.full_name,
        role: formData.role,
        phone: formData.phone || null,
      }).eq('id', editUser.id);
      if (updateError) throw updateError;
      await logActivity(profile.id, 'Updated user profile', 'admin', formData.full_name);
      toast.success('User updated');
      setEditModalOpen(false);
      fetchUsers();
    } catch (err) {
      toast.error('Failed to update');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!toggleUserId || !profile) return;
    setSaving(true);
    try {
      const newStatus = toggleAction === 'activate';
      const { error: updateError } = await supabase.from('user_profiles').update({ is_active: newStatus }).eq('id', toggleUserId);
      if (updateError) throw updateError;
      await logActivity(profile.id, newStatus ? 'Activated user' : 'Deactivated user', 'admin');
      toast.success(newStatus ? 'User activated' : 'User deactivated');
      setToggleUserId(null);
      fetchUsers();
    } catch {
      toast.error('Failed to update status');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const exportData = users.map(u => ({
      Name: u.full_name,
      Email: u.email,
      Role: u.role,
      Phone: u.phone || '',
      Active: u.is_active ? 'Yes' : 'No',
      CreatedAt: u.created_at,
    }));
    exportToCSV(exportData, 'users');
    toast.success('Exported to CSV');
  };

  const filteredUsers = users.filter(u => {
    if (!search) return true;
    const searchLower = search.toLowerCase();
    return u.full_name.toLowerCase().includes(searchLower) ||
           u.email.toLowerCase().includes(searchLower);
  });

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
      case 'manager': return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400';
      case 'employee': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
      case 'customer': return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
      default: return 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  const activeCount = users.filter(u => u.is_active).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">User Management</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Manage users and their roles</p>
        </div>
        <Button variant="outline" onClick={handleExport}>
          <Download className="w-4 h-4" /> Export
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-r from-indigo-500 to-indigo-600 text-white">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-xl">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-indigo-100 text-sm">Total Users</p>
              <p className="text-2xl font-bold">{totalCount}</p>
            </div>
          </div>
        </Card>
        <Card className="bg-gradient-to-r from-green-500 to-green-600 text-white">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-xl">
              <UserCheck className="w-6 h-6" />
            </div>
            <div>
              <p className="text-green-100 text-sm">Active Users</p>
              <p className="text-2xl font-bold">{activeCount}</p>
            </div>
          </div>
        </Card>
        <Card className="bg-gradient-to-r from-gray-500 to-gray-600 text-white">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-xl">
              <UserX className="w-6 h-6" />
            </div>
            <div>
              <p className="text-gray-100 text-sm">Inactive Users</p>
              <p className="text-2xl font-bold">{totalCount - activeCount}</p>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input placeholder="Search by name or email..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select options={roleOptions} value={roleFilter} onChange={e => { setRoleFilter(e.target.value); setPage(1); }} className="w-full sm:w-40" />
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <ErrorMessage message={error} onRetry={fetchUsers} />
        ) : filteredUsers.length === 0 ? (
          <EmptyState title="No users found" message="No users match your search criteria." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">User</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Role</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Status</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Joined</th>
                    <th className="text-right py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map(user => (
                    <tr key={user.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-semibold">
                            {user.full_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">{user.full_name}</p>
                            <p className="text-xs text-gray-500">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-2">
                        <Badge className={getRoleColor(user.role)}>
                          <Shield className="w-3 h-3 mr-1" /> {user.role}
                        </Badge>
                      </td>
                      <td className="py-3 px-2">
                        <Badge className={user.is_active ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-400'}>
                          {user.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-3 px-2 text-gray-600 dark:text-gray-400">{formatDate(user.created_at)}</td>
                      <td className="py-3 px-2">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => openEdit(user)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500" title="Edit">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {user.id !== profile?.id && (
                            <button
                              onClick={() => { setToggleUserId(user.id); setToggleAction(user.is_active ? 'deactivate' : 'activate'); }}
                              className={`p-1.5 rounded-lg ${user.is_active ? 'hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500' : 'hover:bg-green-50 dark:hover:bg-green-900/20 text-green-500'}`}
                              title={user.is_active ? 'Deactivate' : 'Activate'}
                            >
                              {user.is_active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} totalPages={Math.ceil(totalCount / PAGE_SIZE)} onPageChange={setPage} />
          </>
        )}
      </Card>

      <Modal open={editModalOpen} onClose={() => setEditModalOpen(false)} title="Edit User">
        <div className="space-y-4">
          <Input label="Full Name *" value={formData.full_name} onChange={e => setFormData({ ...formData, full_name: e.target.value })} placeholder="John Doe" />
          <Select label="Role" options={roleOptionsForEdit} value={formData.role} onChange={e => setFormData({ ...formData, role: e.target.value })} />
          <Input label="Phone" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} placeholder="+1 234 567 8900" />
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setEditModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>Update</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!toggleUserId}
        onClose={() => setToggleUserId(null)}
        onConfirm={handleToggleStatus}
        loading={saving}
        title={toggleAction === 'activate' ? 'Activate User' : 'Deactivate User'}
        message={toggleAction === 'activate' ? 'Are you sure you want to activate this user?' : 'Are you sure you want to deactivate this user? They will not be able to access the system.'}
      />
    </div>
  );
}
