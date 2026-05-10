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
import type { PasswordEntry } from '@/types';
import { Plus, Search, Edit2, Trash2, Eye, EyeOff, Copy, ExternalLink, KeyRound, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';

const PAGE_SIZE = 10;
const categoryOptions = [
  { value: '', label: 'All Categories' },
  { value: 'general', label: 'General' },
  { value: 'social', label: 'Social Media' },
  { value: 'email', label: 'Email' },
  { value: 'banking', label: 'Banking' },
  { value: 'work', label: 'Work' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'gaming', label: 'Gaming' },
  { value: 'other', label: 'Other' },
];

export default function Passwords() {
  const { profile } = useAuth();
  const [entries, setEntries] = useState<PasswordEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [visiblePasswords, setVisiblePasswords] = useState<Set<string>>(new Set());

  const [modalOpen, setModalOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<PasswordEntry | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showFormPassword, setShowFormPassword] = useState(false);

  const [formData, setFormData] = useState({
    site_name: '',
    site_url: '',
    username: '',
    password_encrypted: '',
    category: 'general',
    tags: '',
    notes: '',
  });

  const fetchEntries = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError('');
    try {
      let query = supabase
        .from('password_entries')
        .select('*', { count: 'exact' })
        .eq('user_id', profile.id)
        .eq('is_deleted', false);

      if (categoryFilter) query = query.eq('category', categoryFilter);

      const { data, count, error: fetchError } = await query
        .order('site_name', { ascending: true })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

      if (fetchError) throw fetchError;
      setEntries(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      setError('Failed to load password entries');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [profile, page, categoryFilter]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const openAdd = () => {
    setEditEntry(null);
    setFormData({
      site_name: '',
      site_url: '',
      username: '',
      password_encrypted: '',
      category: 'general',
      tags: '',
      notes: '',
    });
    setShowFormPassword(false);
    setModalOpen(true);
  };

  const openEdit = (entry: PasswordEntry) => {
    setEditEntry(entry);
    setFormData({
      site_name: entry.site_name,
      site_url: entry.site_url || '',
      username: entry.username || '',
      password_encrypted: entry.password_encrypted,
      category: entry.category,
      tags: entry.tags?.join(', ') || '',
      notes: entry.notes || '',
    });
    setShowFormPassword(false);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!profile) return;
    if (!formData.site_name || !formData.password_encrypted) {
      toast.error('Site name and password are required');
      return;
    }
    setSaving(true);
    try {
      const tagsArray = formData.tags ? formData.tags.split(',').map(t => t.trim()).filter(Boolean) : [];
      const payload = {
        user_id: profile.id,
        site_name: formData.site_name,
        site_url: formData.site_url || null,
        username: formData.username || null,
        password_encrypted: formData.password_encrypted,
        category: formData.category,
        tags: tagsArray,
        notes: formData.notes || null,
      };

      if (editEntry) {
        const { error: updateError } = await supabase.from('password_entries').update(payload).eq('id', editEntry.id);
        if (updateError) throw updateError;
        await logActivity(profile.id, 'Updated password entry', 'passwords', formData.site_name);
        toast.success('Password entry updated');
      } else {
        const { error: insertError } = await supabase.from('password_entries').insert(payload);
        if (insertError) throw insertError;
        await logActivity(profile.id, 'Created password entry', 'passwords', formData.site_name);
        toast.success('Password entry added');
      }
      setModalOpen(false);
      fetchEntries();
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
      const { error: delError } = await supabase.from('password_entries').update({ is_deleted: true }).eq('id', deleteId);
      if (delError) throw delError;
      await logActivity(profile.id, 'Deleted password entry', 'passwords');
      toast.success('Password entry deleted');
      setDeleteId(null);
      fetchEntries();
    } catch {
      toast.error('Failed to delete');
    } finally {
      setSaving(false);
    }
  };

  const togglePasswordVisibility = (id: string) => {
    const newVisible = new Set(visiblePasswords);
    if (newVisible.has(id)) newVisible.delete(id);
    else newVisible.add(id);
    setVisiblePasswords(newVisible);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied!`);
  };

  const filteredEntries = entries.filter(e => {
    if (!search) return true;
    return e.site_name.toLowerCase().includes(search.toLowerCase()) ||
           e.username?.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Password Manager</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Securely store and manage your passwords</p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="w-4 h-4" /> Add Password
        </Button>
      </div>

      <Card className="bg-gradient-to-r from-purple-500 to-purple-600 text-white">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white/20 rounded-xl">
            <KeyRound className="w-8 h-8" />
          </div>
          <div className="flex-1">
            <p className="text-purple-100 text-sm">Stored Passwords</p>
            <p className="text-3xl font-bold">{totalCount}</p>
          </div>
          <ShieldAlert className="w-12 h-12 text-purple-200" />
        </div>
      </Card>

      <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl">
        <p className="text-sm text-yellow-800 dark:text-yellow-200">
          <strong>Note:</strong> Passwords are stored as entered. For sensitive accounts, consider using a dedicated password manager with enterprise-grade encryption.
        </p>
      </div>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input placeholder="Search by site or username..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select options={categoryOptions} value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); setPage(1); }} className="w-full sm:w-40" />
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <ErrorMessage message={error} onRetry={fetchEntries} />
        ) : filteredEntries.length === 0 ? (
          <EmptyState title="No passwords saved" message="Start by adding your first password entry." />
        ) : (
          <>
            <div className="space-y-3">
              {filteredEntries.map(entry => (
                <div key={entry.id} className="p-4 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/50">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-medium text-gray-900 dark:text-white">{entry.site_name}</h3>
                        <Badge className="bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 text-xs">{entry.category}</Badge>
                      </div>
                      {entry.site_url && (
                        <a href={entry.site_url} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1">
                          {entry.site_url} <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                        <div className="flex items-center gap-2">
                          <span className="text-gray-500 dark:text-gray-400">Username:</span>
                          <span className="text-gray-700 dark:text-gray-300">{entry.username || '—'}</span>
                          {entry.username && (
                            <button onClick={() => copyToClipboard(entry.username!, 'Username')} className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded">
                              <Copy className="w-3 h-3 text-gray-400" />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-gray-500 dark:text-gray-400">Password:</span>
                          <span className="text-gray-700 dark:text-gray-300 font-mono">
                            {visiblePasswords.has(entry.id) ? entry.password_encrypted : '••••••••'}
                          </span>
                          <button onClick={() => togglePasswordVisibility(entry.id)} className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded">
                            {visiblePasswords.has(entry.id) ? <EyeOff className="w-3 h-3 text-gray-400" /> : <Eye className="w-3 h-3 text-gray-400" />}
                          </button>
                          <button onClick={() => copyToClipboard(entry.password_encrypted, 'Password')} className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded">
                            <Copy className="w-3 h-3 text-gray-400" />
                          </button>
                        </div>
                      </div>
                      {entry.tags && entry.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {entry.tags.map(tag => (
                            <span key={tag} className="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-xs rounded-full">{tag}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(entry)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => setDeleteId(entry.id)} className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500">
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editEntry ? 'Edit Password' : 'Add Password'}>
        <div className="space-y-4">
          <Input label="Site/App Name *" value={formData.site_name} onChange={e => setFormData({ ...formData, site_name: e.target.value })} placeholder="e.g. Google" />
          <Input label="Website URL" value={formData.site_url} onChange={e => setFormData({ ...formData, site_url: e.target.value })} placeholder="https://..." />
          <Input label="Username / Email" value={formData.username} onChange={e => setFormData({ ...formData, username: e.target.value })} placeholder="your@email.com" />
          <div className="relative">
            <Input
              label="Password *"
              type={showFormPassword ? 'text' : 'password'}
              value={formData.password_encrypted}
              onChange={e => setFormData({ ...formData, password_encrypted: e.target.value })}
              placeholder="Enter password"
            />
            <button
              type="button"
              onClick={() => setShowFormPassword(!showFormPassword)}
              className="absolute right-3 top-8 text-gray-400 hover:text-gray-600"
            >
              {showFormPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <Select label="Category" options={categoryOptions.slice(1)} value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} />
          <Input label="Tags (comma separated)" value={formData.tags} onChange={e => setFormData({ ...formData, tags: e.target.value })} placeholder="work, important" />
          <Textarea label="Notes" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} placeholder="Optional notes..." />
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>{editEntry ? 'Update' : 'Save'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Password"
        message="Are you sure you want to delete this password entry?"
      />
    </div>
  );
}
