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
import { formatDate, getPriorityColor, getStatusColor, exportToCSV } from '@/utils/helpers';
import type { TodoItem } from '@/types';
import { Plus, Search, Download, Edit2, Trash2, Check, Circle, ListTodo, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';

const PAGE_SIZE = 10;
const priorityOptions = [
  { value: '', label: 'All Priorities' },
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

const statusOptions = [
  { value: '', label: 'All Status' },
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const statusOptionsForForm = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function Todos() {
  const { profile } = useAuth();
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editTodo, setEditTodo] = useState<TodoItem | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    notes: '',
    due_date: '',
    priority: 'medium',
    status: 'pending',
    tags: '',
  });

  const fetchTodos = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError('');
    try {
      let query = supabase
        .from('todo_items')
        .select('*', { count: 'exact' })
        .eq('user_id', profile.id)
        .eq('is_deleted', false);

      if (priorityFilter) query = query.eq('priority', priorityFilter);
      if (statusFilter) query = query.eq('status', statusFilter);

      const { data, count, error: fetchError } = await query
        .order('created_at', { ascending: false })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

      if (fetchError) throw fetchError;
      setTodos(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      setError('Failed to load tasks');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [profile, page, priorityFilter, statusFilter]);

  useEffect(() => { fetchTodos(); }, [fetchTodos]);

  const openAdd = () => {
    setEditTodo(null);
    setFormData({
      title: '',
      notes: '',
      due_date: '',
      priority: 'medium',
      status: 'pending',
      tags: '',
    });
    setModalOpen(true);
  };

  const openEdit = (todo: TodoItem) => {
    setEditTodo(todo);
    setFormData({
      title: todo.title,
      notes: todo.notes || '',
      due_date: todo.due_date || '',
      priority: todo.priority,
      status: todo.status,
      tags: todo.tags?.join(', ') || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!profile) return;
    if (!formData.title) {
      toast.error('Title is required');
      return;
    }
    setSaving(true);
    try {
      const tagsArray = formData.tags ? formData.tags.split(',').map(t => t.trim()).filter(Boolean) : [];
      const payload = {
        user_id: profile.id,
        title: formData.title,
        notes: formData.notes || null,
        due_date: formData.due_date || null,
        priority: formData.priority as TodoItem['priority'],
        status: formData.status as TodoItem['status'],
        tags: tagsArray,
      };

      if (editTodo) {
        const { error: updateError } = await supabase.from('todo_items').update(payload).eq('id', editTodo.id);
        if (updateError) throw updateError;
        await logActivity(profile.id, 'Updated task', 'todos', formData.title);
        toast.success('Task updated');
      } else {
        const { error: insertError } = await supabase.from('todo_items').insert(payload);
        if (insertError) throw insertError;
        await logActivity(profile.id, 'Created task', 'todos', formData.title);
        toast.success('Task created');
      }
      setModalOpen(false);
      fetchTodos();
    } catch (err) {
      toast.error('Failed to save');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (todo: TodoItem) => {
    if (!profile) return;
    const newStatus = todo.status === 'completed' ? 'pending' : 'completed';
    try {
      const { error: updateError } = await supabase.from('todo_items').update({ status: newStatus }).eq('id', todo.id);
      if (updateError) throw updateError;
      await logActivity(profile.id, newStatus === 'completed' ? 'Completed task' : 'Reopened task', 'todos', todo.title);
      toast.success(newStatus === 'completed' ? 'Task completed!' : 'Task reopened');
      fetchTodos();
    } catch {
      toast.error('Failed to update');
    }
  };

  const handleDelete = async () => {
    if (!deleteId || !profile) return;
    setSaving(true);
    try {
      const { error: delError } = await supabase.from('todo_items').update({ is_deleted: true }).eq('id', deleteId);
      if (delError) throw delError;
      await logActivity(profile.id, 'Deleted task', 'todos');
      toast.success('Task deleted');
      setDeleteId(null);
      fetchTodos();
    } catch {
      toast.error('Failed to delete');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const exportData = todos.map(t => ({
      Title: t.title,
      Notes: t.notes || '',
      DueDate: t.due_date || '',
      Priority: t.priority,
      Status: t.status,
      Tags: t.tags?.join(', ') || '',
    }));
    exportToCSV(exportData, 'todo_items');
    toast.success('Exported to CSV');
  };

  const filteredTodos = todos.filter(t => {
    if (!search) return true;
    return t.title.toLowerCase().includes(search.toLowerCase());
  });

  const pendingCount = todos.filter(t => t.status === 'pending' || t.status === 'in_progress').length;
  const completedCount = todos.filter(t => t.status === 'completed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">To-Do List</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Manage your tasks and to-dos</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" /> Add Task
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <Download className="w-4 h-4" /> Export
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-r from-blue-500 to-blue-600 text-white">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-xl">
              <ListTodo className="w-6 h-6" />
            </div>
            <div>
              <p className="text-blue-100 text-sm">Total Tasks</p>
              <p className="text-2xl font-bold">{totalCount}</p>
            </div>
          </div>
        </Card>
        <Card className="bg-gradient-to-r from-orange-500 to-orange-600 text-white">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-xl">
              <Circle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-orange-100 text-sm">Pending</p>
              <p className="text-2xl font-bold">{pendingCount}</p>
            </div>
          </div>
        </Card>
        <Card className="bg-gradient-to-r from-green-500 to-green-600 text-white">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-xl">
              <Check className="w-6 h-6" />
            </div>
            <div>
              <p className="text-green-100 text-sm">Completed</p>
              <p className="text-2xl font-bold">{completedCount}</p>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input placeholder="Search tasks..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select options={priorityOptions} value={priorityFilter} onChange={e => { setPriorityFilter(e.target.value); setPage(1); }} className="w-full sm:w-36" />
          <Select options={statusOptions} value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} className="w-full sm:w-36" />
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <ErrorMessage message={error} onRetry={fetchTodos} />
        ) : filteredTodos.length === 0 ? (
          <EmptyState title="No tasks" message="Create your first task to get started." />
        ) : (
          <>
            <div className="space-y-2">
              {filteredTodos.map(todo => (
                <div key={todo.id} className={`p-4 border rounded-xl transition-all ${todo.status === 'completed' ? 'bg-gray-50 dark:bg-gray-800/50' : 'bg-white dark:bg-gray-800 hover:shadow-sm'} border-gray-200 dark:border-gray-700`}>
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => handleToggleStatus(todo)}
                      className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                        todo.status === 'completed'
                          ? 'bg-green-500 border-green-500 text-white'
                          : 'border-gray-300 dark:border-gray-600 hover:border-green-400'
                      }`}
                    >
                      {todo.status === 'completed' && <Check className="w-3 h-3" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className={`font-medium ${todo.status === 'completed' ? 'line-through text-gray-500' : 'text-gray-900 dark:text-white'}`}>
                          {todo.title}
                        </h3>
                        <Badge className={getPriorityColor(todo.priority)}>{todo.priority}</Badge>
                        <Badge className={getStatusColor(todo.status)}>{todo.status.replace('_', ' ')}</Badge>
                      </div>
                      {todo.notes && <p className="text-sm text-gray-500 mt-1">{todo.notes}</p>}
                      <div className="flex items-center gap-4 mt-2 flex-wrap">
                        {todo.due_date && (
                          <span className="flex items-center gap-1 text-xs text-gray-500">
                            <Calendar className="w-3 h-3" /> Due: {formatDate(todo.due_date)}
                          </span>
                        )}
                        {todo.tags && todo.tags.length > 0 && (
                          <div className="flex gap-1">
                            {todo.tags.map(tag => (
                              <span key={tag} className="px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-xs rounded">{tag}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(todo)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => setDeleteId(todo.id)} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500">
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editTodo ? 'Edit Task' : 'Add Task'}>
        <div className="space-y-4">
          <Input label="Title *" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} placeholder="Task title" />
          <Textarea label="Notes" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} placeholder="Optional notes..." />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Due Date" type="date" value={formData.due_date} onChange={e => setFormData({ ...formData, due_date: e.target.value })} />
            <Select label="Priority" options={priorityOptions.slice(1)} value={formData.priority} onChange={e => setFormData({ ...formData, priority: e.target.value })} />
          </div>
          <Select label="Status" options={statusOptionsForForm} value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })} />
          <Input label="Tags (comma separated)" value={formData.tags} onChange={e => setFormData({ ...formData, tags: e.target.value })} placeholder="work, urgent" />
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>{editTodo ? 'Update' : 'Save'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Task"
        message="Are you sure you want to delete this task?"
      />
    </div>
  );
}
