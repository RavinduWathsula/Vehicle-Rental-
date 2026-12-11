import React, { useEffect } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { authService } from '../services/authService';
import DateTimeDisplay from '../components/ui/DateTimeDisplay';
import { NotificationBell } from '../components/ui/NotificationBell';
import { 
  LayoutDashboard, 
  CarFront, 
  CalendarCheck, 
  CalendarDays,
  ClipboardCheck,
  Banknote,
  Headset,
  Users, 
  UserCircle, 
  Wrench, 
  PieChart, 
  Settings,
  LogOut,
  Sun,
  Moon,
  Menu,
  X
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const AdminLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [isSidebarOpen, setSidebarOpen] = React.useState(false);

  // Close sidebar on path change
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    authService.logout();
    navigate('/login');
  };

  const navGroups = [
    { title: 'Overview', links: [
      { name: 'Dashboard', path: '/admin', icon: LayoutDashboard },
    ] },
    { title: 'Rental operations', links: [
      { name: 'Bookings', path: '/admin/bookings', icon: CalendarCheck },
      { name: 'Booking calendar', path: '/admin/calendar', icon: CalendarDays },
      { name: 'Pickup & return', path: '/admin/handovers', icon: ClipboardCheck },
    ] },
    { title: 'Fleet', links: [
      { name: 'Vehicles', path: '/admin/vehicles', icon: CarFront },
      { name: 'Maintenance', path: '/admin/maintenance', icon: Wrench },
    ] },
    { title: 'People', links: [
      { name: 'Customers', path: '/admin/customers', icon: Users },
      { name: 'Drivers', path: '/admin/drivers', icon: UserCircle },
      { name: 'Customer care', path: '/admin/customer-care', icon: Headset },
    ] },
    { title: 'Finance & insights', links: [
      { name: 'Payments', path: '/admin/payments', icon: Banknote },
      { name: 'Reports', path: '/admin/reports', icon: PieChart },
    ] },
    { title: 'System', links: [
      { name: 'Settings', path: '/admin/settings', icon: Settings },
    ] },
  ];

  return (
    <div className="flex h-screen bg-drivex-bg overflow-hidden relative transition-colors duration-300">
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Admin Sidebar */}
      <aside className={`fixed lg:static inset-y-0 left-0 w-64 bg-drivex-sidebar border-r border-drivex-border flex flex-col shrink-0 z-50 transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="h-16 sm:h-20 flex items-center justify-between px-6 border-b border-drivex-border">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-8 h-8 bg-drivex-accent rounded items-center justify-center transform group-hover:rotate-12 transition-all shadow-[0_0_15px_rgba(0,229,255,0.4)] flex">
              <span className="text-drivex-text-inverse font-black italic text-sm leading-none">D</span>
            </div>
            <span className="text-xl font-black tracking-widest text-drivex-text uppercase italic">
              Admin
            </span>
          </Link>
          <button className="lg:hidden text-drivex-text-muted hover:text-drivex-text p-1 rounded-lg" onClick={() => setSidebarOpen(false)}>
            <X size={20} />
          </button>
        </div>
        
        <nav aria-label="Admin sections" className="flex-1 overflow-y-auto px-4 py-5">
          {navGroups.map((group, groupIndex) => (
            <section key={group.title} className={groupIndex ? 'mt-5 border-t border-drivex-border/70 pt-4' : ''}>
              <h2 className="mb-2 px-3 text-[9px] font-black uppercase tracking-[0.2em] text-drivex-text-muted/70">{group.title}</h2>
              <div className="space-y-1">
                {group.links.map((link) => {
                  const Icon = link.icon;
                  const isActive = location.pathname === link.path || (link.path !== '/admin' && location.pathname.startsWith(link.path));
                  return (
                    <Link
                      key={link.path}
                      to={link.path}
                      onClick={() => setSidebarOpen(false)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-[11px] font-bold transition-all relative group ${
                        isActive
                          ? 'text-drivex-accent bg-drivex-accent/10 border-drivex-accent/20 shadow-sm'
                          : 'text-drivex-text-muted border-transparent hover:text-drivex-text hover:bg-drivex-card-hover'
                      }`}
                    >
                      <Icon size={17} className={`shrink-0 ${isActive ? 'text-drivex-accent' : 'text-drivex-text-muted group-hover:text-drivex-text transition-colors'}`} />
                      <span className="uppercase tracking-[0.12em]">{link.name}</span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </nav>
        
        <div className="p-4 border-t border-drivex-border bg-drivex-sidebar">
          <button 
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-4 py-3 text-sm font-bold text-drivex-text-muted hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all uppercase tracking-widest border border-transparent hover:border-red-500/20"
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative z-10">
        {/* Admin Header */}
        <header className="relative z-30 h-16 sm:h-20 bg-drivex-bg/80 backdrop-blur-md border-b border-drivex-border flex items-center justify-between px-4 sm:px-6 lg:px-8 shrink-0 transition-colors duration-300">
          <div className="flex items-center gap-3 sm:gap-4">
            <button 
              className="lg:hidden text-drivex-text-muted hover:text-drivex-text transition-colors p-2 bg-drivex-card border border-drivex-border rounded-lg"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu size={20} />
            </button>
            <div className="hidden sm:block text-drivex-text">
              <DateTimeDisplay />
            </div>
            <div className="sm:hidden font-black tracking-widest uppercase italic text-sm text-drivex-text">
              Admin Portal
            </div>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-4 ml-auto">
            {/* Theme Toggle */}
            <button 
              onClick={toggleTheme}
              className="relative p-2 sm:p-2.5 bg-drivex-card hover:bg-drivex-card-hover border border-drivex-border rounded-full text-drivex-text-muted hover:text-drivex-text transition-colors shadow-sm"
              title="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            <NotificationBell isAdmin />
            <div className="h-6 sm:h-8 w-px bg-drivex-border"></div>
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-bold text-drivex-text uppercase tracking-wider">Super Admin</p>
                <p className="text-[10px] text-drivex-accent uppercase tracking-widest">System Owner</p>
              </div>
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-drivex-accent to-purple-500 p-0.5 shadow-sm">
                <div className="w-full h-full bg-drivex-card rounded-[10px] flex items-center justify-center text-drivex-text text-xs sm:text-sm font-black">
                  SA
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 bg-drivex-bg transition-colors duration-300">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
