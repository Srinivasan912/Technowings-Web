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
import type { IncomeRecord } from '@/types';
import { Plus, Search, Download, Edit2, Trash2, Upload, X, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';

const PAGE_SIZE = 10;
const categoryOptions = [
  { value: '', label: 'All Categories' },
  { value: 'salary', label: 'Salary' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'investment', label: 'Investment' },
  { value: 'business', label: 'Business' },
  { value: 'rental', label: 'Rental' },
  { value: 'refund', label: 'Refund' },
  { value: 'other', label: 'Other' },
];

export default function Income() {
  const { profile } = useAuth();
  const [records, setRecords] = useState<IncomeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<IncomeRecord | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    amount: '',
    category: 'salary',
    source: '',
    date: new Date().toISOString().split('T')[0],
    notes: '',
    attachment_url: '',
    attachment_name: '',
  });

  const [totalIncome, setTotalIncome] = useState(0);

  const fetchRecords = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError('');
    try {
      let query = supabase
        .from('income_records')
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
      setRecords(data || []);
      setTotalCount(count || 0);

      const { data: allData } = await supabase
        .from('income_records')
        .select('amount')
        .eq('user_id', profile.id)
        .eq('is_deleted', false);
      setTotalIncome(allData?.reduce((sum, e) => sum + Number(e.amount), 0) || 0);
    } catch (err) {
      setError('Failed to load income records');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [profile, page, categoryFilter, dateFrom, dateTo]);

  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  const openAdd = () => {
    setEditRecord(null);
    setFormData({
      title: '',
      amount: '',
      category: 'salary',
      source: '',
      date: new Date().toISOString().split('T')[0],
      notes: '',
      attachment_url: '',
      attachment_name: '',
    });
    setModalOpen(true);
  };

  const openEdit = (record: IncomeRecord) => {
    setEditRecord(record);
    setFormData({
      title: record.title,
      amount: String(record.amount),
      category: record.category,
      source: record.source || '',
      date: record.date,
      notes: record.notes || '',
      attachment_url: record.attachment_url || '',
      attachment_name: record.attachment_name || '',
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
        source: formData.source || null,
        date: formData.date,
        notes: formData.notes || null,
        attachment_url: formData.attachment_url || null,
        attachment_name: formData.attachment_name || null,
      };

      if (editRecord) {
        const { error: updateError } = await supabase.from('income_records').update(payload).eq('id', editRecord.id);
        if (updateError) throw updateError;
        await logActivity(profile.id, 'Updated income', 'income', formData.title);
        toast.success('Income updated');
      } else {
        const { error: insertError } = await supabase.from('income_records').insert(payload);
        if (insertError) throw insertError;
        await logActivity(profile.id, 'Created income', 'income', formData.title);
        toast.success('Income added');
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
      const { error: delError } = await supabase.from('income_records').update({ is_deleted: true }).eq('id', deleteId);
      if (delError) throw delError;
      await logActivity(profile.id, 'Deleted income', 'income');
      toast.success('Income deleted');
      setDeleteId(null);
      fetchRecords();
    } catch {
      toast.error('Failed to delete');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const exportData = records.map(r => ({
      Title: r.title,
      Amount: r.amount,
      Category: r.category,
      Source: r.source || '',
      Date: r.date,
      Notes: r.notes || '',
    }));
    exportToCSV(exportData, 'income_records');
    toast.success('Exported to CSV');
  };

  const filteredRecords = records.filter(r => {
    if (!search) return true;
    return r.title.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Income</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Track and manage your income</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" /> Add Income
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <Download className="w-4 h-4" /> Export
          </Button>
        </div>
      </div>

      <Card className="bg-gradient-to-r from-green-500 to-green-600 text-white">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white/20 rounded-xl">
            <TrendingUp className="w-8 h-8" />
          </div>
          <div>
            <p className="text-green-100 text-sm">Total Income</p>
            <p className="text-3xl font-bold">{formatCurrency(totalIncome)}</p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input placeholder="Search income..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select options={categoryOptions} value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); setPage(1); }} className="w-full sm:w-40" />
          <Input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(1); }} className="w-full sm:w-36" />
          <Input type="date" value={dateTo} onChange={e => { setDateTo(e.target.value); setPage(1); }} className="w-full sm:w-36" />
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <ErrorMessage message={error} onRetry={fetchRecords} />
        ) : filteredRecords.length === 0 ? (
          <EmptyState title="No income records" message="Start tracking your income by adding one." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Title</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Amount</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Category</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Source</th>
                    <th className="text-left py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Date</th>
                    <th className="text-right py-3 px-2 font-medium text-gray-500 dark:text-gray-400">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map(record => (
                    <tr key={record.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="py-3 px-2">
                        <p className="text-gray-900 dark:text-white font-medium">{record.title}</p>
                        {record.notes && <p className="text-xs text-gray-500 truncate max-w-[200px]">{record.notes}</p>}
                      </td>
                      <td className="py-3 px-2 text-green-600 dark:text-green-400 font-semibold">{formatCurrency(record.amount)}</td>
                      <td className="py-3 px-2">
                        <Badge className="bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300">{record.category}</Badge>
                      </td>
                      <td className="py-3 px-2 text-gray-600 dark:text-gray-400">{record.source || '—'}</td>
                      <td className="py-3 px-2 text-gray-600 dark:text-gray-400">{formatDate(record.date)}</td>
                      <td className="py-3 px-2">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => openEdit(record)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button onClick={() => setDeleteId(record.id)} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500">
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editRecord ? 'Edit Income' : 'Add Income'}>
        <div className="space-y-4">
          <Input label="Title *" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} placeholder="Income title" />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Amount *" type="number" step="0.01" value={formData.amount} onChange={e => setFormData({ ...formData, amount: e.target.value })} placeholder="0.00" />
            <Input label="Date" type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Select label="Category" options={categoryOptions.slice(1)} value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} />
            <Input label="Source" value={formData.source} onChange={e => setFormData({ ...formData, source: e.target.value })} placeholder="e.g. Company Name" />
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
            <Button onClick={handleSave} loading={saving}>{editRecord ? 'Update' : 'Save'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Income"
        message="Are you sure you want to delete this income record?"
      />
    </div>
  );
}
