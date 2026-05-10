import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { Card } from '@/components/ui/Card';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { formatDate, formatCurrency, formatTime } from '@/utils/helpers';
import {
  Clock, DollarSign, TrendingUp, ListTodo, Bell, Users,
  CheckCircle, XCircle, AlertCircle, ArrowRight
} from 'lucide-react';

interface DashboardStats {
  totalExpenses: number;
  totalIncome: number;
  pendingTodos: number;
  upcomingReminders: number;
  todayAttendance: { present: number; absent: number; late: number };
  recentActivity: Array<{ id: string; action: string; module: string; created_at: string }>;
  todayTasks: Array<{ id: string; title: string; priority: string; status: string }>;
  upcomingRemindersList: Array<{ id: string; title: string; date: string; time: string | null; priority: string }>;
}

export default function Dashboard() {
  const { profile, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return; // Wait for auth to complete
    if (!profile) {
      setLoading(false);
      setError('Unable to load profile. Please try signing out and back in.');
      return;
    }
    fetchStats();
  }, [profile, authLoading]);

  const fetchStats = async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const thisMonth = new Date();
      thisMonth.setDate(1);
      const monthStart = thisMonth.toISOString().split('T')[0];

      // Expenses this month
      const { data: expenses } = await supabase
        .from('expenses')
        .select('amount')
        .eq('user_id', profile.id)
        .eq('is_deleted', false)
        .gte('date', monthStart);

      // Income this month
      const { data: income } = await supabase
        .from('income_records')
        .select('amount')
        .eq('user_id', profile.id)
        .eq('is_deleted', false)
        .gte('date', monthStart);

      // Pending todos
      const { count: pendingTodos } = await supabase
        .from('todo_items')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', profile.id)
        .eq('is_deleted', false)
        .in('status', ['pending', 'in_progress']);

      // Upcoming reminders
      const { count: upcomingReminders } = await supabase
        .from('reminders')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', profile.id)
        .eq('is_deleted', false)
        .eq('status', 'pending')
        .gte('date', today);

      // Today attendance (for admins/managers)
      let todayAttendance = { present: 0, absent: 0, late: 0 };
      if (profile.role === 'admin' || profile.role === 'manager') {
        const { data: attendance } = await supabase
          .from('attendance_records')
          .select('status')
          .eq('date', today);
        if (attendance) {
          todayAttendance.present = attendance.filter(a => a.status === 'present').length;
          todayAttendance.absent = attendance.filter(a => a.status === 'absent').length;
          todayAttendance.late = attendance.filter(a => a.status === 'late').length;
        }
      }

      // Recent activity
      const { data: recentActivity } = await supabase
        .from('activity_logs')
        .select('id, action, module, created_at')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(5);

      // Today tasks
      const { data: todayTasks } = await supabase
        .from('todo_items')
        .select('id, title, priority, status')
        .eq('user_id', profile.id)
        .eq('is_deleted', false)
        .eq('due_date', today)
        .limit(5);

      // Upcoming reminders list
      const { data: upcomingRemindersList } = await supabase
        .from('reminders')
        .select('id, title, date, time, priority')
        .eq('user_id', profile.id)
        .eq('is_deleted', false)
        .eq('status', 'pending')
        .gte('date', today)
        .order('date', { ascending: true })
        .limit(5);

      setStats({
        totalExpenses: expenses?.reduce((sum, e) => sum + Number(e.amount), 0) || 0,
        totalIncome: income?.reduce((sum, i) => sum + Number(i.amount), 0) || 0,
        pendingTodos: pendingTodos || 0,
        upcomingReminders: upcomingReminders || 0,
        todayAttendance,
        recentActivity: recentActivity || [],
        todayTasks: todayTasks || [],
        upcomingRemindersList: upcomingRemindersList || [],
      });
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
        <p className="text-sm text-gray-500">Check browser console for details.</p>
      </div>
    );
  }

  const statCards = [
    { label: 'Monthly Expenses', value: formatCurrency(stats?.totalExpenses || 0), icon: DollarSign, color: 'text-red-600 bg-red-100 dark:bg-red-900/30', link: '/expenses' },
    { label: 'Monthly Income', value: formatCurrency(stats?.totalIncome || 0), icon: TrendingUp, color: 'text-green-600 bg-green-100 dark:bg-green-900/30', link: '/income' },
    { label: 'Pending Tasks', value: stats?.pendingTodos || 0, icon: ListTodo, color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30', link: '/todos' },
    { label: 'Upcoming Reminders', value: stats?.upcomingReminders || 0, icon: Bell, color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/30', link: '/reminders' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Welcome back, {profile?.full_name || 'User'}!</p>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(card => (
          <Link to={card.link} key={card.label}>
            <Card className="hover:shadow-md transition-shadow">
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-xl ${card.color}`}>
                  <card.icon className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{card.label}</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">{card.value}</p>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      {/* Admin Attendance Summary */}
      {(profile?.role === 'admin' || profile?.role === 'manager') && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5" /> Today's Attendance
            </h2>
            <Link to="/attendance" className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1">
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-4 rounded-xl bg-green-50 dark:bg-green-900/20">
              <CheckCircle className="w-8 h-8 text-green-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-green-700 dark:text-green-400">{stats?.todayAttendance.present}</p>
              <p className="text-xs text-green-600 dark:text-green-500">Present</p>
            </div>
            <div className="text-center p-4 rounded-xl bg-red-50 dark:bg-red-900/20">
              <XCircle className="w-8 h-8 text-red-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-red-700 dark:text-red-400">{stats?.todayAttendance.absent}</p>
              <p className="text-xs text-red-600 dark:text-red-500">Absent</p>
            </div>
            <div className="text-center p-4 rounded-xl bg-yellow-50 dark:bg-yellow-900/20">
              <AlertCircle className="w-8 h-8 text-yellow-600 mx-auto mb-2" />
              <p className="text-2xl font-bold text-yellow-700 dark:text-yellow-400">{stats?.todayAttendance.late}</p>
              <p className="text-xs text-yellow-600 dark:text-yellow-500">Late</p>
            </div>
          </div>
        </Card>
      )}

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Tasks */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <ListTodo className="w-5 h-5" /> Today's Tasks
            </h2>
            <Link to="/todos" className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1">
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          {stats?.todayTasks && stats.todayTasks.length > 0 ? (
            <ul className="space-y-2">
              {stats.todayTasks.map(task => (
                <li key={task.id} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50">
                  <div className={`w-2 h-2 rounded-full ${task.priority === 'urgent' ? 'bg-red-500' : task.priority === 'high' ? 'bg-orange-500' : task.priority === 'medium' ? 'bg-yellow-500' : 'bg-green-500'}`} />
                  <span className="flex-1 text-sm text-gray-700 dark:text-gray-300 truncate">{task.title}</span>
                  <span className="text-xs capitalize text-gray-500">{task.status.replace('_', ' ')}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">No tasks due today</p>
          )}
        </Card>

        {/* Upcoming Reminders */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Bell className="w-5 h-5" /> Upcoming Reminders
            </h2>
            <Link to="/reminders" className="text-sm text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1">
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          {stats?.upcomingRemindersList && stats.upcomingRemindersList.length > 0 ? (
            <ul className="space-y-2">
              {stats.upcomingRemindersList.map(reminder => (
                <li key={reminder.id} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50">
                  <div className={`w-2 h-2 rounded-full ${reminder.priority === 'urgent' ? 'bg-red-500' : reminder.priority === 'high' ? 'bg-orange-500' : reminder.priority === 'medium' ? 'bg-yellow-500' : 'bg-green-500'}`} />
                  <span className="flex-1 text-sm text-gray-700 dark:text-gray-300 truncate">{reminder.title}</span>
                  <span className="text-xs text-gray-500">{formatDate(reminder.date)} {reminder.time && formatTime(reminder.time)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">No upcoming reminders</p>
          )}
        </Card>
      </div>

      {/* Recent Activity */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Clock className="w-5 h-5" /> Recent Activity
          </h2>
        </div>
        {stats?.recentActivity && stats.recentActivity.length > 0 ? (
          <ul className="space-y-2">
            {stats.recentActivity.map(activity => (
              <li key={activity.id} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50">
                <div className="w-2 h-2 rounded-full bg-indigo-500" />
                <span className="flex-1 text-sm text-gray-700 dark:text-gray-300">
                  <span className="font-medium">{activity.action}</span> in <span className="capitalize">{activity.module}</span>
                </span>
                <span className="text-xs text-gray-500">{formatDate(activity.created_at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">No recent activity</p>
        )}
      </Card>
    </div>
  );
}
