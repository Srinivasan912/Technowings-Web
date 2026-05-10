import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { logActivity } from '@/services/activityService';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Pagination } from '@/components/ui/Pagination';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { exportToCSV } from '@/utils/helpers';
import type { SavedAddress } from '@/types';
import { Plus, Search, Download, Edit2, Trash2, MapPin, Phone, Mail, Building } from 'lucide-react';
import toast from 'react-hot-toast';

const PAGE_SIZE = 10;

export default function Addresses() {
  const { profile } = useAuth();
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editAddress, setEditAddress] = useState<SavedAddress | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    company: '',
    phone: '',
    email: '',
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    country: '',
    postal_code: '',
    notes: '',
  });

  const fetchAddresses = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError('');
    try {
      const { data, count, error: fetchError } = await supabase
        .from('saved_addresses')
        .select('*', { count: 'exact' })
        .eq('user_id', profile.id)
        .eq('is_deleted', false)
        .order('name', { ascending: true })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

      if (fetchError) throw fetchError;
      setAddresses(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      setError('Failed to load addresses');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [profile, page]);

  useEffect(() => { fetchAddresses(); }, [fetchAddresses]);

  const openAdd = () => {
    setEditAddress(null);
    setFormData({
      name: '', company: '', phone: '', email: '',
      address_line1: '', address_line2: '', city: '', state: '', country: '', postal_code: '', notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (addr: SavedAddress) => {
    setEditAddress(addr);
    setFormData({
      name: addr.name,
      company: addr.company || '',
      phone: addr.phone || '',
      email: addr.email || '',
      address_line1: addr.address_line1 || '',
      address_line2: addr.address_line2 || '',
      city: addr.city || '',
      state: addr.state || '',
      country: addr.country || '',
      postal_code: addr.postal_code || '',
      notes: addr.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!profile) return;
    if (!formData.name) {
      toast.error('Name is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        user_id: profile.id,
        name: formData.name,
        company: formData.company || null,
        phone: formData.phone || null,
        email: formData.email || null,
        address_line1: formData.address_line1 || null,
        address_line2: formData.address_line2 || null,
        city: formData.city || null,
        state: formData.state || null,
        country: formData.country || null,
        postal_code: formData.postal_code || null,
        notes: formData.notes || null,
      };

      if (editAddress) {
        const { error: updateError } = await supabase.from('saved_addresses').update(payload).eq('id', editAddress.id);
        if (updateError) throw updateError;
        await logActivity(profile.id, 'Updated address', 'addresses', formData.name);
        toast.success('Address updated');
      } else {
        const { error: insertError } = await supabase.from('saved_addresses').insert(payload);
        if (insertError) throw insertError;
        await logActivity(profile.id, 'Created address', 'addresses', formData.name);
        toast.success('Address saved');
      }
      setModalOpen(false);
      fetchAddresses();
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
      const { error: delError } = await supabase.from('saved_addresses').update({ is_deleted: true }).eq('id', deleteId);
      if (delError) throw delError;
      await logActivity(profile.id, 'Deleted address', 'addresses');
      toast.success('Address deleted');
      setDeleteId(null);
      fetchAddresses();
    } catch {
      toast.error('Failed to delete');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const exportData = addresses.map(a => ({
      Name: a.name,
      Company: a.company || '',
      Phone: a.phone || '',
      Email: a.email || '',
      Address1: a.address_line1 || '',
      Address2: a.address_line2 || '',
      City: a.city || '',
      State: a.state || '',
      Country: a.country || '',
      PostalCode: a.postal_code || '',
      Notes: a.notes || '',
    }));
    exportToCSV(exportData, 'addresses');
    toast.success('Exported to CSV');
  };

  const filteredAddresses = addresses.filter(a => {
    if (!search) return true;
    const searchLower = search.toLowerCase();
    return a.name.toLowerCase().includes(searchLower) ||
           a.company?.toLowerCase().includes(searchLower) ||
           a.email?.toLowerCase().includes(searchLower) ||
           a.city?.toLowerCase().includes(searchLower);
  });

  const formatAddress = (a: SavedAddress) => {
    const parts = [a.address_line1, a.address_line2, a.city, a.state, a.postal_code, a.country].filter(Boolean);
    return parts.join(', ') || '—';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Address Book</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Store contacts and addresses</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" /> Add Address
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <Download className="w-4 h-4" /> Export
          </Button>
        </div>
      </div>

      <Card className="bg-gradient-to-r from-teal-500 to-teal-600 text-white">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white/20 rounded-xl">
            <MapPin className="w-8 h-8" />
          </div>
          <div>
            <p className="text-teal-100 text-sm">Saved Addresses</p>
            <p className="text-3xl font-bold">{totalCount}</p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input placeholder="Search by name, company, email, or city..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
        </div>

        {loading ? (
          <LoadingSpinner />
        ) : error ? (
          <ErrorMessage message={error} onRetry={fetchAddresses} />
        ) : filteredAddresses.length === 0 ? (
          <EmptyState title="No addresses saved" message="Start by adding your first contact." />
        ) : (
          <>
            <div className="space-y-3">
              {filteredAddresses.map(addr => (
                <div key={addr.id} className="p-4 border border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/50">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-gray-900 dark:text-white">{addr.name}</h3>
                        {addr.company && (
                          <span className="flex items-center gap-1 text-sm text-gray-500">
                            <Building className="w-3 h-3" /> {addr.company}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm mt-2">
                        {addr.phone && (
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <Phone className="w-4 h-4 text-gray-400" /> {addr.phone}
                          </div>
                        )}
                        {addr.email && (
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                            <Mail className="w-4 h-4 text-gray-400" /> {addr.email}
                          </div>
                        )}
                      </div>
                      <div className="flex items-start gap-2 text-sm text-gray-500 dark:text-gray-400 mt-2">
                        <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0 mt-0.5" />
                        <span>{formatAddress(addr)}</span>
                      </div>
                      {addr.notes && <p className="text-xs text-gray-500 mt-2 italic">{addr.notes}</p>}
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(addr)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => setDeleteId(addr.id)} className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500">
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editAddress ? 'Edit Address' : 'Add Address'} size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Name *" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} placeholder="John Doe" />
            <Input label="Company" value={formData.company} onChange={e => setFormData({ ...formData, company: e.target.value })} placeholder="Company name" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Phone" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} placeholder="+1 234 567 8900" />
            <Input label="Email" type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} placeholder="email@example.com" />
          </div>
          <Input label="Address Line 1" value={formData.address_line1} onChange={e => setFormData({ ...formData, address_line1: e.target.value })} placeholder="123 Main Street" />
          <Input label="Address Line 2" value={formData.address_line2} onChange={e => setFormData({ ...formData, address_line2: e.target.value })} placeholder="Apt 4B" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Input label="City" value={formData.city} onChange={e => setFormData({ ...formData, city: e.target.value })} placeholder="New York" />
            <Input label="State" value={formData.state} onChange={e => setFormData({ ...formData, state: e.target.value })} placeholder="NY" />
            <Input label="Postal Code" value={formData.postal_code} onChange={e => setFormData({ ...formData, postal_code: e.target.value })} placeholder="10001" />
            <Input label="Country" value={formData.country} onChange={e => setFormData({ ...formData, country: e.target.value })} placeholder="USA" />
          </div>
          <Textarea label="Notes" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} placeholder="Optional notes..." />
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} loading={saving}>{editAddress ? 'Update' : 'Save'}</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Address"
        message="Are you sure you want to delete this address?"
      />
    </div>
  );
}
