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
import { formatDate, formatCurrency, exportToCSV } from '@/utils/helpers';
import type { Expense } from '@/types';
import { Plus, Search, Download, Edit2, Trash2, Upload, X, DollarSign } from 'lucide-react';
import toast from 'react-hot-toast';

const PAGE_SIZE = 10;
const categoryOptions = [
  { value: '', label: 'All Categories' },
  { value: 'general', label: 'General' },
  { value: 'travel', label: 'Travel' },
  { value: 'food', label: 'Food & Dining' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'supplies', label: 'Supplies' },
  { value: 'equipment', label: 'Equipment' },
  { value: 'services', label: 'Services' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'other', label: 'Other' },
];

const paymentMethods = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'upi', label: 'UPI' },
  { value: 'other', label: 'Other' },
];

export default function Expenses() {
  const { profile } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editExpense, setEditExpense] = useState<Expense | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    amount: '',
    category: 'general',
    date: new Date().toISOString().split('T')[0],
    payment_method: 'cash',
    notes: '',
    attachment_url: '',
    attachment_name: '',
  });

  const [totalExpenses, setTotalExpenses] = useState(0);

  const fetchExpenses = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError('');
    try {
      let query = supabase
        .from('expenses')
        .select('*', { count: 'exact' })
        .eq('user_id', profile.id)
        .eq('is_deleted', false);

      if (categoryFilter) query = query.eq('category', categoryFilter);
      if (dateFrom) query = query.gte('date', dateFrom);
      if (dateTo) query = query.lte('date', dateTo);

      const { data, count, error: fetchError } = await query
        .order('date', { ascending: false })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

      if (fetchError) throw fetchError;
      setExpenses(data || []);
      setTotalCount(count || 0);

      // Calculate total
      const { data: allData } = await supabase
        .from('expenses')
        .select('amount')
        .eq('user_id', profile.id)
        .eq('is_deleted', false);
      setTotalExpenses(allData?.reduce((sum, e) => sum + Number(e.amount), 0) || 0);
    } catch (err) {
      setError('Failed to load expenses');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [profile, page, categoryFilter, dateFrom, dateTo]);

  useEffect(() => { fetchExpenses(); }, [fetchExpenses]);

  const openAdd = () => {
    setEditExpense(null);
    setFormData({
      title: '',
      amount: '',
      category: 'general',
      date: new Date().toISOString().split('T')[0],
      payment_method: 'cash',
      notes: '',
      attachment_url: '',
      attachment_name: '',
    });
    setModalOpen(true);
  };

  const openEdit = (expense: Expense) => {
    setEditExpense(expense);
    setFormData({
      title: expense.title,
      amount: String(expense.amount),
      category: expense.category,
      date: expense.date,
      payment_method: expense.payment_method,
      notes: expense.notes || '',
      attachment_url: expense.attachment_url || '',
      attachment_name: expense.attachment_name || '',
    });
    setModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const fileName = `${profile.id}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('attachments').upload(fileName, file);
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from('attachments').getPublicUrl(fileName);
      setFormData({ ...formData, attachment_url: urlData.publicUrl, attachment_name: file.name });
      toast.success('File uploaded');
    } catch (err) {
      toast.error('Upload failed');
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!profile) return;
    if (!formData.title || !formData.amount) {
      toast.error('Please fill required fields');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        user_id: profile.id,
        title: formData.title,
        amount: parseFloat(formData.amount),
        category: formData.category,
        date: formData.date,
        payment_method: formData.payment_method,
        notes: formData.notes || null,
        attachment_url: formData.attachment_url || null,
        attachment_name: formData.attachment_name || null,
      };

      if (editExpense) {
        const { error: updateError } = await supabase.from('expenses').update(payload).eq('id', editExpense.id);
        if (updateError) throw updateError;
        await logActivity(profile.id, 'Updated expense', 'expenses', formData.title);
        toast.success('Expense updated');
      } else {
        const { error: insertError } = await supabase.from('expenses').insert(payload);
        if (insertError) throw insertError;
        await logActivity(profile.id, 'Created expense', 'expenses', formData.title);
        toast.success('Expense added');
      }
      setModalOpen(false);
      fetchExpenses();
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
      const { error: delError } = await supabase.from('expenses').update({ is_deleted: true }).eq('id', deleteId);
      if (delError) throw delError;
      await logActivity(profile.id, 'Deleted expense', 'expenses');
      toast.success('Expense deleted');
      setDeleteId(null);
      fetchExpenses();
    } catch {
      toast.error('Failed to delete');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const exportData = expenses.map(e => ({
      Title: e.title,
      Amount: e.amount,
      Category: e.category,
      Date: e.date,
      PaymentMethod: e.payment_method,
      Notes: e.notes || '',
    }));
    exportToCSV(exportData, 'expenses');
    toast.success('Exported to CSV');
  };

  const filteredExpenses = expenses.filter(e => {
    if (!search) return true;
    return e.title.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Expenses</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Track and manage your expenses</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" /> Add Expense
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <Download className="w-4 h-4" /> Export
          </Button>
        </div>
      </div>

      {/* Summary Card */}
      <Card className="bg-gradient-to-r from-red-500 to-red-600 text-white">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white/20 rounded-xl">
            <DollarSign className="w-8 h-8" />
          </div>
          <div>
            <p className="text-red-100 text-sm">Total Expenses</p>
            <p className="text-3xl font-bold">{formatCurrency(totalExpenses)}</p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input placeholder="Search expenses..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select options={categoryOptions} value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); setPage(1); }} className="w-full sm:w-40" />
          <Input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(1); }} className="w-full sm:w-36" placeholder="From" />
          <Input type="date" value={dateTo} onChange={e => { setDateTo(e.target.value); setPage(1); }} className="w-full sm:w-36" placeholder="To" />
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <ErrorMessage message={error} onRetry={fetchExpenses} />
        ) : filteredExpenses.length === 0 ? (
          <EmptyState title="No expenses found" message="Start tracking your expenses by adding one." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Title</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Amount</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Category</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Date</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Payment</th>
                    <th className="text-right py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExpenses.map(expense => (
                    <tr key={expense.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="py-3 px-2">
                        <p className="text-gray-900 dark:text-white font-medium">{expense.title}</p>
                        {expense.notes && <p className="text-xs text-gray-500 truncate max-w-[200px]">{expense.notes}</p>}
                      </td>
                      <td className="py-3 px-2 text-red-600 dark:text-red-400 font-semibold">{formatCurrency(expense.amount)}</td>
                      <td className="py-3 px-2">
                        <Badge className="bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300">{expense.category}</Badge>
                      </td>
                      <td className="py-3 px-2 text-gray-600 dark:text-gray-400">{formatDate(expense.date)}</td>
                      <td className="py-3 px-2 text-gray-600 dark:text-gray-400 capitalize">{expense.payment_method.replace('_', ' ')}</td>
                      <td className="py-3 px-2">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => openEdit(expense)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button onClick={() => setDeleteId(expense.id)} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500">
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editExpense ? 'Edit Expense' : 'Add Expense'}>
        <div className="space-y-4">
          <Input label="Title *" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} placeholder="Expense title" />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Amount *" type="number" step="0.01" value={formData.amount} onChange={e => setFormData({ ...formData, amount: e.target.value })} placeholder="0.00" />
            <Input label="Date" type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select label="Category" options={categoryOptions.slice(1)} value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} />
            <Select label="Payment Method" options={paymentMethods} value={formData.payment_method} onChange={e => setFormData({ ...formData, payment_method: e.target.value })} />
          </div>
          <Textarea label="Notes" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} placeholder="Optional notes..." />
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Attachment</label>
            {formData.attachment_url ? (
              <div className="flex items-center gap-2 p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <span className="text-sm text-gray-600 dark:text-gray-300 flex-1 truncate">{formData.attachment_name}</span>
                <button onClick={() => setFormData({ ...formData, attachment_url: '', attachment_name: '' })} className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded">
                  <X className="w-4 h-4 text-gray-500" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg cursor-pointer hover:border-indigo-400">
                <Upload className="w-5 h-5 text-gray-400" />
                <span className="text-sm text-gray-500">{uploading ? 'Uploading...' : 'Upload file'}</span>
                <input type="file" className="hidden" onChange={handleFileUpload} disabled={uploading} />
              </label>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>{editExpense ? 'Update' : 'Save'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Expense"
        message="Are you sure you want to delete this expense?"
      />
    </div>
  );
}
