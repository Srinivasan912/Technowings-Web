import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';
import { logActivity } from '@/services/activityService';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Sun, Moon, Monitor, User, Lock, Palette, Shield } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Settings() {
  const { profile, refreshProfile, updatePassword } = useAuth();
  const { theme, setTheme } = useTheme();
  
  const [profileData, setProfileData] = useState({
    full_name: '',
    phone: '',
  });
  const [passwordData, setPasswordData] = useState({
    newPassword: '',
    confirmPassword: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  useEffect(() => {
    if (profile) {
      setProfileData({
        full_name: profile.full_name || '',
        phone: profile.phone || '',
      });
    }
  }, [profile]);

  const handleSaveProfile = async () => {
    if (!profile) return;
    setProfileError('');
    setProfileSuccess('');
    if (!profileData.full_name) {
      setProfileError('Name is required');
      return;
    }
    setSavingProfile(true);
    try {
      const { error } = await supabase.from('user_profiles').update({
        full_name: profileData.full_name,
        phone: profileData.phone || null,
      }).eq('id', profile.id);
      if (error) throw error;
      await refreshProfile();
      await logActivity(profile.id, 'Updated profile', 'settings');
      setProfileSuccess('Profile updated successfully');
      toast.success('Profile updated');
    } catch (err) {
      setProfileError('Failed to update profile');
      console.error(err);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    setPasswordError('');
    setPasswordSuccess('');
    if (!passwordData.newPassword) {
      setPasswordError('Please enter a new password');
      return;
    }
    if (passwordData.newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      return;
    }
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError('Passwords do not match');
      return;
    }
    setSavingPassword(true);
    try {
      const { error } = await updatePassword(passwordData.newPassword);
      if (error) {
        setPasswordError(error);
        return;
      }
      if (profile) await logActivity(profile.id, 'Changed password', 'settings');
      setPasswordSuccess('Password updated successfully');
      setPasswordData({ newPassword: '', confirmPassword: '' });
      toast.success('Password updated');
    } catch {
      setPasswordError('Failed to update password');
    } finally {
      setSavingPassword(false);
    }
  };

  const themeOptions = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
      case 'manager': return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400';
      case 'employee': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
      case 'customer': return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
      default: return 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300';
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Manage your account and preferences</p>
      </div>

      {/* Profile Section */}
      <Card>
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg">
            <User className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Profile Information</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">Update your personal details</p>
          </div>
        </div>

        <div className="space-y-4">
          {profileError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-600 dark:text-red-400">
              {profileError}
            </div>
          )}
          {profileSuccess && (
            <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-sm text-green-600 dark:text-green-400">
              {profileSuccess}
            </div>
          )}
          <Input
            label="Email"
            value={profile?.email || ''}
            disabled
            className="bg-gray-50 dark:bg-gray-700/50"
          />
          <Input
            label="Full Name"
            value={profileData.full_name}
            onChange={e => setProfileData({ ...profileData, full_name: e.target.value })}
            placeholder="Your name"
          />
          <Input
            label="Phone"
            value={profileData.phone}
            onChange={e => setProfileData({ ...profileData, phone: e.target.value })}
            placeholder="+1 234 567 8900"
          />
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500 dark:text-gray-400">Role:</span>
            <Badge className={getRoleColor(profile?.role || '')}>
              <Shield className="w-3 h-3 mr-1" /> {profile?.role}
            </Badge>
          </div>
          <div className="pt-2">
            <Button onClick={handleSaveProfile} loading={savingProfile}>Save Profile</Button>
          </div>
        </div>
      </Card>

      {/* Theme Section */}
      <Card>
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
            <Palette className="w-5 h-5 text-purple-600 dark:text-purple-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Appearance</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">Choose your preferred theme</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {themeOptions.map(option => (
            <button
              key={option.value}
              onClick={() => setTheme(option.value as 'light' | 'dark' | 'system')}
              className={`p-4 rounded-xl border-2 transition-all ${
                theme === option.value
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
            >
              <option.icon className={`w-6 h-6 mx-auto mb-2 ${theme === option.value ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500'}`} />
              <p className={`text-sm font-medium ${theme === option.value ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-700 dark:text-gray-300'}`}>
                {option.label}
              </p>
            </button>
          ))}
        </div>
      </Card>

      {/* Password Section */}
      <Card>
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-orange-100 dark:bg-orange-900/30 rounded-lg">
            <Lock className="w-5 h-5 text-orange-600 dark:text-orange-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Change Password</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">Update your password</p>
          </div>
        </div>

        <div className="space-y-4">
          {passwordError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-600 dark:text-red-400">
              {passwordError}
            </div>
          )}
          {passwordSuccess && (
            <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-sm text-green-600 dark:text-green-400">
              {passwordSuccess}
            </div>
          )}
          <Input
            label="New Password"
            type="password"
            value={passwordData.newPassword}
            onChange={e => setPasswordData({ ...passwordData, newPassword: e.target.value })}
            placeholder="Min 6 characters"
          />
          <Input
            label="Confirm New Password"
            type="password"
            value={passwordData.confirmPassword}
            onChange={e => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
            placeholder="Repeat password"
          />
          <div className="pt-2">
            <Button onClick={handleChangePassword} loading={savingPassword}>Update Password</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
