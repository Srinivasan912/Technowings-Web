# Technowings - Business Operations Management

A production-grade full-stack business web application built with React, Vite, TypeScript, Tailwind CSS, and Supabase.

## Features

- **Authentication**: Email/password login, signup, forgot password, reset password
- **User Roles**: Admin, Manager, Employee, Customer with role-based access
- **Dashboard**: Overview cards, recent activity, quick actions, summaries
- **Attendance**: Check-in/out, status tracking, admin controls
- **Expenses**: Track expenses with categories, attachments, filters
- **Income**: Track income sources with categories, attachments
- **Password Manager**: Securely store site credentials
- **Link Manager**: Save and organize useful links
- **Address Book**: Store contacts and addresses
- **Reminders**: Schedule and manage reminders
- **To-Do List**: Task management with priorities and status
- **User Management**: Admin controls for user roles and status
- **Settings**: Profile, theme preferences, password change
- **Dark Mode**: Light, dark, and system theme support
- **CSV Export**: Export data from all modules
- **File Uploads**: Supabase Storage for attachments

## Tech Stack

- React 19
- Vite 7
- TypeScript
- Tailwind CSS 4
- Supabase (Auth, Database, Storage)
- React Router 6
- Lucide Icons
- React Hot Toast
- date-fns

## Setup Instructions

### 1. Supabase Setup

1. Go to [Supabase](https://supabase.com) and create a new project
2. Go to SQL Editor and run the contents of `supabase/schema.sql`
3. Go to Storage and create a bucket called `attachments` (set to public or use signed URLs)
4. Copy your project URL and anon key from Settings > API

### 2. Environment Variables

Create a `.env` file in the project root:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key
```

### 3. Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

### 4. Netlify Deployment

#### Option A: Git Import (Recommended)

1. Push your code to GitHub/GitLab/Bitbucket
2. Go to [Netlify](https://app.netlify.com)
3. Click "Add new site" > "Import an existing project"
4. Connect your repository
5. Configure build settings:
   - Build command: `npm run build`
   - Publish directory: `dist`
6. Add environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
7. Deploy!

#### Option B: Manual Deploy

```bash
npm run build
# Upload the `dist` folder to Netlify
```

## Database Schema

The SQL schema creates the following tables:

- `user_profiles` - User accounts linked to Supabase Auth
- `attendance_records` - Employee attendance tracking
- `expenses` - Expense tracking with attachments
- `income_records` - Income tracking with attachments
- `password_entries` - Password storage (not encrypted - use with caution)
- `saved_links` - Bookmark manager
- `saved_addresses` - Contact/address book
- `reminders` - Calendar reminders
- `todo_items` - Task management
- `activity_logs` - User activity tracking

All tables include:
- UUID primary keys
- `created_at` and `updated_at` timestamps
- Row Level Security (RLS) policies
- User ownership fields

## Row Level Security

RLS policies are enabled for all tables:
- Users can only access their own data
- Admins/Managers can view all data in certain modules
- Automatic `updated_at` triggers

## Project Structure

```
src/
├── components/
│   ├── layout/          # App layout components
│   ├── ui/              # Reusable UI components
│   └── ProtectedRoute.tsx
├── hooks/
│   ├── useAuth.tsx      # Authentication context
│   └── useTheme.tsx     # Theme context
├── lib/
│   └── supabase.ts      # Supabase client
├── pages/               # Page components
├── services/            # API services
├── types/               # TypeScript types
├── utils/               # Utility functions
├── App.tsx              # Main app with routing
├── main.tsx             # Entry point
└── index.css            # Global styles

supabase/
└── schema.sql           # Database schema
```

## Security Notes

1. **Password Manager**: Passwords are stored as entered in the database. For sensitive credentials, consider using a dedicated password manager with proper encryption.

2. **RLS Policies**: Row Level Security is enabled but review and customize policies based on your requirements.

3. **Environment Variables**: Never commit `.env` files with real credentials.

4. **Authentication**: Uses Supabase Auth which handles secure password hashing and session management.

## License

MIT
