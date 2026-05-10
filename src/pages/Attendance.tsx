import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { logActivity } from '@/services/activityService';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Pagination } from '@/components/ui/Pagination';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { formatDate, formatDateTime, getStatusColor, exportToCSV } from '@/utils/helpers';
import type { AttendanceRecord, UserProfile } from '@/types';
import { Plus, Search, Download, Edit2, Trash2, LogIn, LogOut } from 'lucide-react';
import toast from 'react-hot-toast';

const PAGE_SIZE = 10;
const statusOptions = [
  { value: '', label: 'All Status' },
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'late', label: 'Late' },
  { value: 'half_day', label: 'Half Day' },
  { value: 'leave', label: 'Leave' },
];

export default function Attendance() {
  const { profile } = useAuth();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [users, setUsers] = useState<Pick<UserProfile, 'id' | 'full_name' | 'email'>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<AttendanceRecord | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    user_id: '',
    date: new Date().toISOString().split('T')[0],
    status: 'present',
    check_in: '',
    check_out: '',
    notes: '',
  });

  const isAdmin = profile?.role === 'admin' || profile?.role === 'manager';

  const fetchRecords = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError('');
    try {
      let query = supabase
        .from('attendance_records')
        .select('*, user_profiles(id, full_name, email)', { count: 'exact' });

      if (!isAdmin) {
        query = query.eq('user_id', profile.id);
      }
      if (statusFilter) query = query.eq('status', statusFilter);
      if (dateFilter) query = query.eq('date', dateFilter);

      const { data, count, error: fetchError } = await query
        .order('date', { ascending: false })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

      if (fetchError) throw fetchError;
      setRecords(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      setError('Failed to load attendance records');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [profile, isAdmin, page, statusFilter, dateFilter]);

  const fetchUsers = useCallback(async () => {
    if (!isAdmin) return;
    const { data } = await supabase.from('user_profiles').select('id, full_name, email').eq('is_active', true);
    setUsers(data || []);
  }, [isAdmin]);

  useEffect(() => { fetchRecords(); }, [fetchRecords]);
  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const openAdd = () => {
    setEditRecord(null);
    setFormData({
      user_id: isAdmin ? '' : profile?.id || '',
      date: new Date().toISOString().split('T')[0],
      status: 'present',
      check_in: '',
      check_out: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (rec: AttendanceRecord) => {
    setEditRecord(rec);
    setFormData({
      user_id: rec.user_id,
      date: rec.date,
      status: rec.status,
      check_in: rec.check_in ? rec.check_in.slice(11, 16) : '',
      check_out: rec.check_out ? rec.check_out.slice(11, 16) : '',
      notes: rec.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!profile) return;
    if (!formData.user_id || !formData.date) {
      toast.error('Please fill required fields');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        user_id: formData.user_id,
        date: formData.date,
        status: formData.status,
        check_in: formData.check_in ? `${formData.date}T${formData.check_in}:00` : null,
        check_out: formData.check_out ? `${formData.date}T${formData.check_out}:00` : null,
        notes: formData.notes || null,
      };

      if (editRecord) {
        const { error: updateError } = await supabase.from('attendance_records').update(payload).eq('id', editRecord.id);
        if (updateError) throw updateError;
        await logActivity(profile.id, 'Updated attendance record', 'attendance');
        toast.success('Attendance updated');
      } else {
        const { error: insertError } = await supabase.from('attendance_records').insert(payload);
        if (insertError) throw insertError;
        await logActivity(profile.id, 'Created attendance record', 'attendance');
        toast.success('Attendance recorded');
      }
      setModalOpen(false);
      fetchRecords();
    } catch (err) {
      toast.error('Failed to save');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId || !profile) return;
    setSaving(true);
    try {
      const { error: delError } = await supabase.from('attendance_records').delete().eq('id', deleteId);
      if (delError) throw delError;
      await logActivity(profile.id, 'Deleted attendance record', 'attendance');
      toast.success('Record deleted');
      setDeleteId(null);
      fetchRecords();
    } catch {
      toast.error('Failed to delete');
    } finally {
      setSaving(false);
    }
  };

  const handleCheckIn = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const now = new Date().toISOString();
      
      const { data: existing } = await supabase
        .from('attendance_records')
        .select('id')
        .eq('user_id', profile.id)
        .eq('date', today)
        .single();

      if (existing) {
        toast.error('Already checked in today');
        setSaving(false);
        return;
      }

      const { error: insertError } = await supabase.from('attendance_records').insert({
        user_id: profile.id,
        date: today,
        status: 'present',
        check_in: now,
      });
      if (insertError) throw insertError;
      await logActivity(profile.id, 'Checked in', 'attendance');
      toast.success('Checked in successfully');
      fetchRecords();
    } catch (err) {
      toast.error('Failed to check in');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleCheckOut = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const now = new Date().toISOString();

      const { data: existing } = await supabase
        .from('attendance_records')
        .select('id, check_out')
        .eq('user_id', profile.id)
        .eq('date', today)
        .single();

      if (!existing) {
        toast.error('No check-in record found for today');
        setSaving(false);
        return;
      }

      if (existing.check_out) {
        toast.error('Already checked out today');
        setSaving(false);
        return;
      }

      const { error: updateError } = await supabase
        .from('attendance_records')
        .update({ check_out: now })
        .eq('id', existing.id);
      if (updateError) throw updateError;
      await logActivity(profile.id, 'Checked out', 'attendance');
      toast.success('Checked out successfully');
      fetchRecords();
    } catch (err) {
      toast.error('Failed to check out');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const exportData = records.map(r => ({
      Date: r.date,
      Employee: (r.user_profiles as UserProfile)?.full_name || 'N/A',
      Status: r.status,
      CheckIn: r.check_in || '',
      CheckOut: r.check_out || '',
      Notes: r.notes || '',
    }));
    exportToCSV(exportData, 'attendance_records');
    toast.success('Exported to CSV');
  };

  const filteredRecords = records.filter(r => {
    if (!search) return true;
    const userName = (r.user_profiles as UserProfile)?.full_name || '';
    return userName.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Attendance</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Track and manage attendance records</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isAdmin && (
            <>
              <Button onClick={handleCheckIn} loading={saving} variant="secondary">
                <LogIn className="w-4 h-4" /> Check In
              </Button>
              <Button onClick={handleCheckOut} loading={saving} variant="secondary">
                <LogOut className="w-4 h-4" /> Check Out
              </Button>
            </>
          )}
          {isAdmin && (
            <Button onClick={openAdd}>
              <Plus className="w-4 h-4" /> Add Record
            </Button>
          )}
          <Button variant="outline" onClick={handleExport}>
            <Download className="w-4 h-4" /> Export
          </Button>
        </div>
      </div>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search by name..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            options={statusOptions}
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            className="w-full sm:w-40"
          />
          <Input
            type="date"
            value={dateFilter}
            onChange={e => { setDateFilter(e.target.value); setPage(1); }}
            className="w-full sm:w-40"
          />
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <ErrorMessage message={error} onRetry={fetchRecords} />
        ) : filteredRecords.length === 0 ? (
          <EmptyState title="No attendance records" message="Start by checking in or adding a record." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Date</th>
                    {isAdmin && <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Employee</th>}
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Status</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Check In</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Check Out</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Notes</th>
                    <th className="text-right py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map(rec => (
                    <tr key={rec.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="py-3 px-2 text-gray-900 dark:text-white">{formatDate(rec.date)}</td>
                      {isAdmin && <td className="py-3 px-2 text-gray-700 dark:text-gray-300">{(rec.user_profiles as UserProfile)?.full_name || 'N/A'}</td>}
                      <td className="py-3 px-2">
                        <Badge className={getStatusColor(rec.status)}>{rec.status.replace('_', ' ')}</Badge>
                      </td>
                      <td className="py-3 px-2 text-gray-600 dark:text-gray-400">{rec.check_in ? formatDateTime(rec.check_in).slice(-5) : '—'}</td>
                      <td className="py-3 px-2 text-gray-600 dark:text-gray-400">{rec.check_out ? formatDateTime(rec.check_out).slice(-5) : '—'}</td>
                      <td className="py-3 px-2 text-gray-600 dark:text-gray-400 max-w-[150px] truncate">{rec.notes || '—'}</td>
                      <td className="py-3 px-2">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => openEdit(rec)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {isAdmin && (
                            <button onClick={() => setDeleteId(rec.id)} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500">
                              <Trash2 className="w-4 h-4" />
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editRecord ? 'Edit Attendance' : 'Add Attendance'}>
        <div className="space-y-4">
          {isAdmin && (
            <Select
              label="Employee"
              value={formData.user_id}
              onChange={e => setFormData({ ...formData, user_id: e.target.value })}
              options={[{ value: '', label: 'Select Employee' }, ...users.map(u => ({ value: u.id, label: u.full_name }))]}
            />
          )}
          <Input label="Date" type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
          <Select
            label="Status"
            value={formData.status}
            onChange={e => setFormData({ ...formData, status: e.target.value })}
            options={statusOptions.slice(1)}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Check In Time" type="time" value={formData.check_in} onChange={e => setFormData({ ...formData, check_in: e.target.value })} />
            <Input label="Check Out Time" type="time" value={formData.check_out} onChange={e => setFormData({ ...formData, check_out: e.target.value })} />
          </div>
          <Textarea label="Notes" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} placeholder="Optional notes..." />
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>{editRecord ? 'Update' : 'Save'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Record"
        message="Are you sure you want to delete this attendance record?"
      />
    </div>
  );
}
