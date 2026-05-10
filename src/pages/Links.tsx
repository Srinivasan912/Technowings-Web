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
import { exportToCSV } from '@/utils/helpers';
import type { SavedLink } from '@/types';
import { Plus, Search, Download, Edit2, Trash2, ExternalLink, Link2 } from 'lucide-react';
import toast from 'react-hot-toast';

const PAGE_SIZE = 12;
const categoryOptions = [
  { value: '', label: 'All Categories' },
  { value: 'general', label: 'General' },
  { value: 'work', label: 'Work' },
  { value: 'reference', label: 'Reference' },
  { value: 'tools', label: 'Tools' },
  { value: 'learning', label: 'Learning' },
  { value: 'entertainment', label: 'Entertainment' },
  { value: 'news', label: 'News' },
  { value: 'social', label: 'Social' },
  { value: 'other', label: 'Other' },
];

export default function Links() {
  const { profile } = useAuth();
  const [links, setLinks] = useState<SavedLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editLink, setEditLink] = useState<SavedLink | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    url: '',
    category: 'general',
    tags: '',
    notes: '',
  });

  const fetchLinks = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError('');
    try {
      let query = supabase
        .from('saved_links')
        .select('*', { count: 'exact' })
        .eq('user_id', profile.id)
        .eq('is_deleted', false);

      if (categoryFilter) query = query.eq('category', categoryFilter);

      const { data, count, error: fetchError } = await query
        .order('created_at', { ascending: false })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

      if (fetchError) throw fetchError;
      setLinks(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      setError('Failed to load links');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [profile, page, categoryFilter]);

  useEffect(() => { fetchLinks(); }, [fetchLinks]);

  const openAdd = () => {
    setEditLink(null);
    setFormData({ title: '', url: '', category: 'general', tags: '', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (link: SavedLink) => {
    setEditLink(link);
    setFormData({
      title: link.title,
      url: link.url,
      category: link.category,
      tags: link.tags?.join(', ') || '',
      notes: link.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!profile) return;
    if (!formData.title || !formData.url) {
      toast.error('Title and URL are required');
      return;
    }
    setSaving(true);
    try {
      const tagsArray = formData.tags ? formData.tags.split(',').map(t => t.trim()).filter(Boolean) : [];
      const payload = {
        user_id: profile.id,
        title: formData.title,
        url: formData.url,
        category: formData.category,
        tags: tagsArray,
        notes: formData.notes || null,
      };

      if (editLink) {
        const { error: updateError } = await supabase.from('saved_links').update(payload).eq('id', editLink.id);
        if (updateError) throw updateError;
        await logActivity(profile.id, 'Updated link', 'links', formData.title);
        toast.success('Link updated');
      } else {
        const { error: insertError } = await supabase.from('saved_links').insert(payload);
        if (insertError) throw insertError;
        await logActivity(profile.id, 'Created link', 'links', formData.title);
        toast.success('Link saved');
      }
      setModalOpen(false);
      fetchLinks();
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
      const { error: delError } = await supabase.from('saved_links').update({ is_deleted: true }).eq('id', deleteId);
      if (delError) throw delError;
      await logActivity(profile.id, 'Deleted link', 'links');
      toast.success('Link deleted');
      setDeleteId(null);
      fetchLinks();
    } catch {
      toast.error('Failed to delete');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const exportData = links.map(l => ({
      Title: l.title,
      URL: l.url,
      Category: l.category,
      Tags: l.tags?.join(', ') || '',
      Notes: l.notes || '',
    }));
    exportToCSV(exportData, 'saved_links');
    toast.success('Exported to CSV');
  };

  const filteredLinks = links.filter(l => {
    if (!search) return true;
    return l.title.toLowerCase().includes(search.toLowerCase()) ||
           l.url.toLowerCase().includes(search.toLowerCase());
  });

  const getDomain = (url: string) => {
    try {
      const u = new URL(url);
      return u.hostname.replace('www.', '');
    } catch {
      return url;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Link Manager</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Save and organize your useful links</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" /> Add Link
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <Download className="w-4 h-4" /> Export
          </Button>
        </div>
      </div>

      <Card className="bg-gradient-to-r from-blue-500 to-blue-600 text-white">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white/20 rounded-xl">
            <Link2 className="w-8 h-8" />
          </div>
          <div>
            <p className="text-blue-100 text-sm">Saved Links</p>
            <p className="text-3xl font-bold">{totalCount}</p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input placeholder="Search links..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select options={categoryOptions} value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); setPage(1); }} className="w-full sm:w-40" />
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <ErrorMessage message={error} onRetry={fetchLinks} />
        ) : filteredLinks.length === 0 ? (
          <EmptyState title="No links saved" message="Start by adding your first useful link." />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredLinks.map(link => (
                <div key={link.id} className="p-4 border border-gray-200 dark:border-gray-700 rounded-xl hover:shadow-md transition-shadow group">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="font-medium text-gray-900 dark:text-white truncate flex-1">{link.title}</h3>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openEdit(link)} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setDeleteId(link.id)} className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 mb-2 truncate"
                  >
                    {getDomain(link.url)} <ExternalLink className="w-3 h-3 flex-shrink-0" />
                  </a>
                  <Badge className="bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300 text-xs">{link.category}</Badge>
                  {link.tags && link.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {link.tags.slice(0, 3).map(tag => (
                        <span key={tag} className="px-1.5 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs rounded">{tag}</span>
                      ))}
                      {link.tags.length > 3 && <span className="text-xs text-gray-400">+{link.tags.length - 3}</span>}
                    </div>
                  )}
                  {link.notes && <p className="text-xs text-gray-500 mt-2 line-clamp-2">{link.notes}</p>}
                </div>
              ))}
            </div>
            <Pagination page={page} totalPages={Math.ceil(totalCount / PAGE_SIZE)} onPageChange={setPage} />
          </>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editLink ? 'Edit Link' : 'Add Link'}>
        <div className="space-y-4">
          <Input label="Title *" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} placeholder="Link title" />
          <Input label="URL *" value={formData.url} onChange={e => setFormData({ ...formData, url: e.target.value })} placeholder="https://..." />
          <Select label="Category" options={categoryOptions.slice(1)} value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} />
          <Input label="Tags (comma separated)" value={formData.tags} onChange={e => setFormData({ ...formData, tags: e.target.value })} placeholder="design, tools" />
          <Textarea label="Notes" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} placeholder="Optional notes..." />
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>{editLink ? 'Update' : 'Save'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Link"
        message="Are you sure you want to delete this link?"
      />
    </div>
  );
}
