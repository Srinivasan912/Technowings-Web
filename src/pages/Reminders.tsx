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
import { formatDate, formatTime, getPriorityColor, getStatusColor, exportToCSV } from '@/utils/helpers';
import type { Reminder } from '@/types';
import { Plus, Search, Download, Edit2, Trash2, Check, Bell, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';

const PAGE_SIZE = 10;
const typeOptions = [
  { value: '', label: 'All Types' },
  { value: 'general', label: 'General' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'deadline', label: 'Deadline' },
  { value: 'follow_up', label: 'Follow Up' },
  { value: 'personal', label: 'Personal' },
  { value: 'other', label: 'Other' },
];

const priorityOptions = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

const statusOptions = [
  { value: '', label: 'All Status' },
  { value: 'pending', label: 'Pending' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function Reminders() {
  const { profile } = useAuth();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editReminder, setEditReminder] = useState<Reminder | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    date: new Date().toISOString().split('T')[0],
    time: '',
    type: 'general',
    priority: 'medium',
    status: 'pending',
  });

  const fetchReminders = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError('');
    try {
      let query = supabase
        .from('reminders')
        .select('*', { count: 'exact' })
        .eq('user_id', profile.id)
        .eq('is_deleted', false);

      if (typeFilter) query = query.eq('type', typeFilter);
      if (statusFilter) query = query.eq('status', statusFilter);

      const { data, count, error: fetchError } = await query
        .order('date', { ascending: true })
        .order('time', { ascending: true })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

      if (fetchError) throw fetchError;
      setReminders(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      setError('Failed to load reminders');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [profile, page, typeFilter, statusFilter]);

  useEffect(() => { fetchReminders(); }, [fetchReminders]);

  const openAdd = () => {
    setEditReminder(null);
    setFormData({
      title: '',
      description: '',
      date: new Date().toISOString().split('T')[0],
      time: '',
      type: 'general',
      priority: 'medium',
      status: 'pending',
    });
    setModalOpen(true);
  };

  const openEdit = (reminder: Reminder) => {
    setEditReminder(reminder);
    setFormData({
      title: reminder.title,
      description: reminder.description || '',
      date: reminder.date,
      time: reminder.time || '',
      type: reminder.type,
      priority: reminder.priority,
      status: reminder.status,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!profile) return;
    if (!formData.title || !formData.date) {
      toast.error('Title and date are required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        user_id: profile.id,
        title: formData.title,
        description: formData.description || null,
        date: formData.date,
        time: formData.time || null,
        type: formData.type as Reminder['type'],
        priority: formData.priority as Reminder['priority'],
        status: formData.status as Reminder['status'],
      };

      if (editReminder) {
        const { error: updateError } = await supabase.from('reminders').update(payload).eq('id', editReminder.id);
        if (updateError) throw updateError;
        await logActivity(profile.id, 'Updated reminder', 'reminders', formData.title);
        toast.success('Reminder updated');
      } else {
        const { error: insertError } = await supabase.from('reminders').insert(payload);
        if (insertError) throw insertError;
        await logActivity(profile.id, 'Created reminder', 'reminders', formData.title);
        toast.success('Reminder created');
      }
      setModalOpen(false);
      fetchReminders();
    } catch (err) {
      toast.error('Failed to save');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (id: string) => {
    if (!profile) return;
    try {
      const { error: updateError } = await supabase.from('reminders').update({ status: 'completed' }).eq('id', id);
      if (updateError) throw updateError;
      await logActivity(profile.id, 'Completed reminder', 'reminders');
      toast.success('Reminder completed');
      fetchReminders();
    } catch {
      toast.error('Failed to update');
    }
  };

  const handleDelete = async () => {
    if (!deleteId || !profile) return;
    setSaving(true);
    try {
      const { error: delError } = await supabase.from('reminders').update({ is_deleted: true }).eq('id', deleteId);
      if (delError) throw delError;
      await logActivity(profile.id, 'Deleted reminder', 'reminders');
      toast.success('Reminder deleted');
      setDeleteId(null);
      fetchReminders();
    } catch {
      toast.error('Failed to delete');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const exportData = reminders.map(r => ({
      Title: r.title,
      Description: r.description || '',
      Date: r.date,
      Time: r.time || '',
      Type: r.type,
      Priority: r.priority,
      Status: r.status,
    }));
    exportToCSV(exportData, 'reminders');
    toast.success('Exported to CSV');
  };

  const filteredReminders = reminders.filter(r => {
    if (!search) return true;
    return r.title.toLowerCase().includes(search.toLowerCase());
  });

  const pendingCount = reminders.filter(r => r.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reminders</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Schedule and manage your reminders</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" /> Add Reminder
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <Download className="w-4 h-4" /> Export
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="bg-gradient-to-r from-amber-500 to-amber-600 text-white">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-xl">
              <Bell className="w-8 h-8" />
            </div>
            <div>
              <p className="text-amber-100 text-sm">Pending Reminders</p>
              <p className="text-3xl font-bold">{pendingCount}</p>
            </div>
          </div>
        </Card>
        <Card className="bg-gradient-to-r from-indigo-500 to-indigo-600 text-white">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-xl">
              <Calendar className="w-8 h-8" />
            </div>
            <div>
              <p className="text-indigo-100 text-sm">Total Reminders</p>
              <p className="text-3xl font-bold">{totalCount}</p>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input placeholder="Search reminders..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select options={typeOptions} value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setPage(1); }} className="w-full sm:w-36" />
          <Select options={statusOptions} value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} className="w-full sm:w-36" />
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <ErrorMessage message={error} onRetry={fetchReminders} />
        ) : filteredReminders.length === 0 ? (
          <EmptyState title="No reminders" message="Create your first reminder to get started." />
        ) : (
          <>
            <div className="space-y-3">
              {filteredReminders.map(reminder => (
                <div key={reminder.id} className={`p-4 border rounded-xl ${reminder.status === 'completed' ? 'bg-gray-50 dark:bg-gray-800/50 opacity-75' : 'bg-white dark:bg-gray-800'} border-gray-200 dark:border-gray-700`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className={`font-medium ${reminder.status === 'completed' ? 'line-through text-gray-500' : 'text-gray-900 dark:text-white'}`}>{reminder.title}</h3>
                        <Badge className={getPriorityColor(reminder.priority)}>{reminder.priority}</Badge>
                        <Badge className={getStatusColor(reminder.status)}>{reminder.status}</Badge>
                        <Badge className="bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 text-xs">{reminder.type.replace('_', ' ')}</Badge>
                      </div>
                      {reminder.description && <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{reminder.description}</p>}
                      <div className="flex items-center gap-4 text-sm text-gray-500 mt-2">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" /> {formatDate(reminder.date)}
                        </span>
                        {reminder.time && (
                          <span className="flex items-center gap-1">
                            <Bell className="w-4 h-4" /> {formatTime(reminder.time)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      {reminder.status === 'pending' && (
                        <button onClick={() => handleComplete(reminder.id)} className="p-2 rounded-lg hover:bg-green-50 dark:hover:bg-green-900/20 text-green-600" title="Mark complete">
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      <button onClick={() => openEdit(reminder)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => setDeleteId(reminder.id)} className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <Pagination page={page} totalPages={Math.ceil(totalCount / PAGE_SIZE)} onPageChange={setPage} />
          </>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editReminder ? 'Edit Reminder' : 'Add Reminder'}>
        <div className="space-y-4">
          <Input label="Title *" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} placeholder="Reminder title" />
          <Textarea label="Description" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} placeholder="Optional description..." />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Date *" type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
            <Input label="Time" type="time" value={formData.time} onChange={e => setFormData({ ...formData, time: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <Select label="Type" options={typeOptions.slice(1)} value={formData.type} onChange={e => setFormData({ ...formData, type: e.target.value })} />
            <Select label="Priority" options={priorityOptions} value={formData.priority} onChange={e => setFormData({ ...formData, priority: e.target.value })} />
            <Select label="Status" options={statusOptions.slice(1)} value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })} />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>{editReminder ? 'Update' : 'Save'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Reminder"
        message="Are you sure you want to delete this reminder?"
      />
    </div>
  );
}
