import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  CarFront,
  CalendarCheck,
  Banknote,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Wrench,
  ShieldCheck,
  Activity,
  ArrowUpRight,
  Zap,
  MapPin,
  UserCheck,
  BarChart3,
  Sparkles,
  ChevronRight,
  Award,
  Database,
  Plus
} from 'lucide-react';
import { apiFetch } from '../../services/api';

interface RevenuePoint {
  date: string;
  label: string;
  revenue: number;
  bookings: number;
}

interface DashboardData {
  stats: {
    totalRevenue: number;
    totalBookings: number;
    activeBookings: number;
    pendingBookings: number;
    completedBookings: number;
    cancelledBookings: number;
    totalCustomers: number;
    fleetSize: number;
    availableVehicles: number;
    rentedVehicles: number;
    maintenanceVehicles: number;
    totalDrivers: number;
    availableDrivers: number;
  };
  recentBookings: any[];
  revenueSeries: RevenuePoint[];
  topVehicles: any[];
  maintenanceWatch: any[];
}

const DEFAULT_DATA: DashboardData = {
  stats: {
    totalRevenue: 0,
    totalBookings: 0,
    activeBookings: 0,
    pendingBookings: 0,
    completedBookings: 0,
    cancelledBookings: 0,
    totalCustomers: 0,
    fleetSize: 0,
    availableVehicles: 0,
    rentedVehicles: 0,
    maintenanceVehicles: 0,
    totalDrivers: 0,
    availableDrivers: 0
  },
  recentBookings: [],
  revenueSeries: [],
  topVehicles: [],
  maintenanceWatch: []
};

export const AdminDashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData>(DEFAULT_DATA);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [chartMetric, setChartMetric] = useState<'revenue' | 'bookings'>('revenue');
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);
  const [bookingFilter, setBookingFilter] = useState<'all' | 'pending' | 'active' | 'completed' | 'cancelled'>('all');

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const res = await apiFetch('/admin/dashboard');
      if (res.success && res.data) {
        setData({
          stats: { ...DEFAULT_DATA.stats, ...(res.data.stats || {}) },
          recentBookings: res.data.recentBookings || [],
          revenueSeries: res.data.revenueSeries || [],
          topVehicles: res.data.topVehicles || [],
          maintenanceWatch: res.data.maintenanceWatch || []
        });
        setLastUpdated(new Date());
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'GOOD MORNING';
    if (hour < 17) return 'GOOD AFTERNOON';
    return 'GOOD EVENING';
  }, []);

  const { stats } = data;
  const fleetTotal = stats.fleetSize || 0;
  const readinessPct = fleetTotal > 0 ? Math.round((stats.availableVehicles / fleetTotal) * 100) : 100;
  const utilizationPct = fleetTotal > 0 ? Math.round((stats.rentedVehicles / fleetTotal) * 100) : 0;
  const avgTicket = stats.totalBookings > 0 ? stats.totalRevenue / Math.max(1, stats.totalBookings - stats.cancelledBookings) : 0;

  // Filtered recent bookings
  const filteredBookings = useMemo(() => {
    if (bookingFilter === 'all') return data.recentBookings;
    return data.recentBookings.filter((b) => {
      const s = (b.booking_status || 'pending').toLowerCase();
      if (bookingFilter === 'active') return s === 'active' || s === 'confirmed';
      return s === bookingFilter;
    });
  }, [data.recentBookings, bookingFilter]);

  // 7-day chart calculations
  const series = useMemo(() => {
    if (data.revenueSeries && data.revenueSeries.length > 0) return data.revenueSeries;
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - idx));
      return {
        date: d.toISOString().split('T')[0],
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        revenue: 0,
        bookings: 0
      };
    });
  }, [data.revenueSeries]);

  const maxMetricValue = useMemo(() => {
    const vals = series.map((p) => (chartMetric === 'revenue' ? p.revenue : p.bookings));
    return Math.max(...vals, chartMetric === 'revenue' ? 100 : 1);
  }, [series, chartMetric]);

  const activePointIndex = hoveredDayIndex !== null ? hoveredDayIndex : series.length - 1;
  const activePoint = series[activePointIndex];

  // SVG Area path coordinates (viewBox 0 0 600 180)
  const chartCoords = useMemo(() => {
    const width = 600;
    const height = 160;
    const padX = 28;
    const padY = 20;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;

    const points = series.map((pt, idx) => {
      const val = chartMetric === 'revenue' ? pt.revenue : pt.bookings;
      const x = padX + (series.length > 1 ? (idx / (series.length - 1)) * usableW : usableW / 2);
      const ratio = maxMetricValue > 0 ? val / maxMetricValue : 0;
      const y = height - padY - ratio * usableH;
      return { x, y, val, pt };
    });

    if (points.length === 0) return { points: [], linePath: '', areaPath: '' };

    const linePath = points.reduce((acc, p, idx) => {
      if (idx === 0) return `M ${p.x} ${p.y}`;
      const prev = points[idx - 1];
      const cx1 = prev.x + (p.x - prev.x) * 0.45;
      const cx2 = prev.x + (p.x - prev.x) * 0.55;
      return `${acc} C ${cx1} ${prev.y}, ${cx2} ${p.y}, ${p.x} ${p.y}`;
    }, '');

    const areaPath = `${linePath} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`;
    return { points, linePath, areaPath };
  }, [series, chartMetric, maxMetricValue]);

  // Fleet Donut Chart calculations
  const donutSegments = useMemo(() => {
    const total = Math.max(1, fleetTotal);
    const radius = 54;
    const circumference = 2 * Math.PI * radius;

    const segments = [
      { label: 'Available', count: stats.availableVehicles, color: '#00E5FF' },
      { label: 'On Trip', count: stats.rentedVehicles, color: '#A855F7' },
      { label: 'Service', count: stats.maintenanceVehicles, color: '#F59E0B' }
    ];

    let offset = 0;
    return segments.map((seg) => {
      const pct = seg.count / total;
      const dash = pct * circumference;
      const item = { ...seg, dash, offset, circumference, radius };
      offset += dash;
      return item;
    });
  }, [fleetTotal, stats.availableVehicles, stats.rentedVehicles, stats.maintenanceVehicles]);

  const maxTopRevenue = useMemo(() => {
    return Math.max(...(data.topVehicles || []).map((v) => parseFloat(v.revenue || 0)), 1);
  }, [data.topVehicles]);

  const statCards = [
    {
      label: 'Total Revenue',
      value: `LKR ${stats.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      subtext: `Avg LKR ${avgTicket.toLocaleString(undefined, { maximumFractionDigits: 0 })} / booking`,
      badge: 'Verified',
      icon: Banknote,
      accentBg: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
      glow: 'from-cyan-500/15 via-transparent to-transparent',
      sparkPoints: '0,26 18,22 36,24 54,14 72,17 90,8 108,4'
    },
    {
      label: 'Active & Confirmed',
      value: stats.activeBookings.toString(),
      subtext: `${stats.pendingBookings} awaiting approval • ${stats.completedBookings} completed`,
      badge: `${stats.totalBookings} Total`,
      icon: CalendarCheck,
      accentBg: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
      glow: 'from-purple-500/15 via-transparent to-transparent',
      sparkPoints: '0,24 18,18 36,20 54,11 72,14 90,9 108,6'
    },
    {
      label: 'Fleet Readiness',
      value: `${stats.availableVehicles} / ${fleetTotal}`,
      subtext: `${readinessPct}% ready • ${utilizationPct}% deployed on trips`,
      badge: `${stats.maintenanceVehicles} in service`,
      icon: CarFront,
      accentBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      glow: 'from-emerald-500/15 via-transparent to-transparent',
      progress: readinessPct
    },
    {
      label: 'Clients & Chauffeurs',
      value: stats.totalCustomers.toString(),
      subtext: `${stats.availableDrivers} of ${stats.totalDrivers} chauffeurs standing by`,
      badge: 'Active Network',
      icon: Users,
      accentBg: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      glow: 'from-amber-500/15 via-transparent to-transparent',
      sparkPoints: '0,27 18,25 36,19 54,16 72,12 90,10 108,5'
    }
  ];

  const quickCommands = [
    { label: 'Manage Fleet', desc: 'Vehicles & pricing', icon: CarFront, path: '/admin/vehicles', color: 'text-cyan-400' },
    { label: 'Reservations', desc: 'Approve & dispatch', icon: CalendarCheck, path: '/admin/bookings', color: 'text-purple-400' },
    { label: 'Customers', desc: 'Accounts & history', icon: Users, path: '/admin/customers', color: 'text-emerald-400' },
    { label: 'Chauffeurs', desc: 'Driver roster', icon: UserCheck, path: '/admin/drivers', color: 'text-amber-400' },
    { label: 'Maintenance', desc: 'Service schedule', icon: Wrench, path: '/admin/maintenance', color: 'text-rose-400' },
    { label: 'Analytics', desc: 'Financial reports', icon: BarChart3, path: '/admin/reports', color: 'text-sky-400' }
  ];

  return (
    <div className="space-y-6 sm:space-y-8 pb-20 max-w-[1600px] mx-auto">

      {/* 1. EXECUTIVE COMMAND HEADER */}
      <motion.header
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative bg-gradient-to-br from-drivex-sidebar via-drivex-card to-drivex-sidebar border border-drivex-border rounded-3xl p-6 sm:p-8 overflow-hidden shadow-xl"
      >
        {/* Ambient Glow Accents */}
        <div className="absolute -top-24 -right-24 w-80 h-80 bg-drivex-accent/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-1/3 w-72 h-72 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-widest bg-drivex-accent/10 text-drivex-accent border border-drivex-accent/30">
                <span className="w-2 h-2 rounded-full bg-drivex-accent animate-pulse" />
                Operations Command Center
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <ShieldCheck size={12} />
                MySQL Telemetry Live
              </span>
              <span className="text-[11px] text-drivex-text-muted font-mono hidden sm:inline">
                Synced {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-drivex-text italic uppercase tracking-tight">
              {greeting}, <span className="text-drivex-accent">COMMANDER</span>
            </h1>
            <p className="text-drivex-text-muted text-xs sm:text-sm max-w-2xl">
              Real-time overview of fleet utilization, revenue velocity, pending reservation approvals, and maintenance health across DriveX.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={fetchDashboardData}
              className="px-4 py-2.5 bg-drivex-card hover:bg-drivex-card-hover border border-drivex-border hover:border-drivex-accent text-drivex-text rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 shadow-sm cursor-pointer"
              title="Refresh Telemetry"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin text-drivex-accent' : 'text-drivex-accent'} />
              <span>Sync</span>
            </button>

            <button
              onClick={() => navigate('/admin/vehicles')}
              className="px-4 py-2.5 bg-drivex-card hover:bg-drivex-card-hover border border-drivex-border hover:border-drivex-accent text-drivex-text rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Plus size={15} className="text-drivex-accent" />
              <span>Fleet Inventory</span>
            </button>

            <button
              onClick={() => navigate('/admin/reports')}
              className="px-5 py-2.5 bg-drivex-accent hover:bg-drivex-accent-hover text-drivex-text-inverse font-black uppercase tracking-widest text-xs rounded-xl shadow-lg shadow-drivex-accent/25 transition-all flex items-center gap-2 cursor-pointer"
            >
              <BarChart3 size={15} />
              <span>Full Analytics</span>
            </button>
          </div>
        </div>
      </motion.header>

      {/* 2. KPI TELEMETRY GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {statCards.map((card, index) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.07 }}
            className="p-6 bg-drivex-card border border-drivex-border hover:border-drivex-accent/60 rounded-2xl relative overflow-hidden group transition-all shadow-sm"
          >
            <div className={`absolute inset-0 bg-gradient-to-br ${card.glow} opacity-60 pointer-events-none`} />

            <div className="relative z-10 flex flex-col justify-between h-full">
              <div className="flex items-start justify-between mb-4">
                <div className={`p-3 rounded-xl border ${card.accentBg}`}>
                  <card.icon size={22} />
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-drivex-sidebar border border-drivex-border text-drivex-text-muted">
                  <TrendingUp size={11} className="text-drivex-accent" />
                  {card.badge}
                </span>
              </div>

              <div>
                <p className="text-[11px] font-bold text-drivex-text-muted uppercase tracking-widest mb-1">
                  {card.label}
                </p>
                <p className="text-2xl sm:text-3xl font-black text-drivex-text tracking-tight truncate">
                  {card.value}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-drivex-border/60 flex items-center justify-between gap-3">
                <span className="text-[11px] text-drivex-text-muted font-medium truncate">
                  {card.subtext}
                </span>

                {card.progress !== undefined ? (
                  <div className="w-16 h-1.5 bg-drivex-sidebar rounded-full overflow-hidden shrink-0 border border-drivex-border">
                    <div
                      className="h-full bg-emerald-400 rounded-full transition-all duration-700"
                      style={{ width: `${card.progress}%` }}
                    />
                  </div>
                ) : card.sparkPoints ? (
                  <svg width="64" height="22" viewBox="0 0 110 30" className="shrink-0 opacity-80">
                    <polyline
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-drivex-accent"
                      points={card.sparkPoints}
                    />
                  </svg>
                ) : null}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* 3. ANALYTICS ROW: 7-DAY VELOCITY CHART + FLEET READINESS RING */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 7-Day Revenue & Booking Chart (8 cols) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="lg:col-span-8 bg-drivex-card border border-drivex-border rounded-2xl p-6 shadow-sm flex flex-col justify-between"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Activity size={16} className="text-drivex-accent" />
                <h2 className="text-base sm:text-lg font-black text-drivex-text uppercase tracking-wider">
                  7-Day Performance Velocity
                </h2>
              </div>
              <p className="text-xs text-drivex-text-muted">
                Daily reservation volume and earned revenue across the past 7 days
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-drivex-sidebar border border-drivex-border rounded-xl self-start">
              <button
                onClick={() => setChartMetric('revenue')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  chartMetric === 'revenue'
                    ? 'bg-drivex-accent text-drivex-text-inverse shadow-sm'
                    : 'text-drivex-text-muted hover:text-drivex-text'
                }`}
              >
                Revenue
              </button>
              <button
                onClick={() => setChartMetric('bookings')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  chartMetric === 'bookings'
                    ? 'bg-drivex-accent text-drivex-text-inverse shadow-sm'
                    : 'text-drivex-text-muted hover:text-drivex-text'
                }`}
              >
                Bookings
              </button>
            </div>
          </div>

          {/* Active Point Telemetry Readout */}
          {activePoint && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 mb-4 rounded-xl bg-drivex-sidebar border border-drivex-border">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-md bg-drivex-accent/15 text-drivex-accent font-mono text-xs font-bold uppercase">
                  {activePoint.label} ({activePoint.date})
                </span>
                <span className="text-xs text-drivex-text-muted">Hover chart nodes to inspect daily stats</span>
              </div>
              <div className="flex items-center gap-5">
                <div className="text-right">
                  <span className="block text-[10px] uppercase tracking-wider text-drivex-text-muted font-bold">Revenue</span>
                  <span className="text-sm font-black text-drivex-text">
                    LKR {activePoint.revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] uppercase tracking-wider text-drivex-text-muted font-bold">Trips</span>
                  <span className="text-sm font-black text-drivex-accent">{activePoint.bookings}</span>
                </div>
              </div>
            </div>
          )}

          {/* Interactive SVG Area Chart */}
          <div className="relative w-full h-52 select-none">
            <svg viewBox="0 0 600 180" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="drivexChartArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Horizontal dashed grid lines */}
              {[30, 75, 120, 155].map((yPos) => (
                <line
                  key={yPos}
                  x1="20"
                  y1={yPos}
                  x2="580"
                  y2={yPos}
                  stroke="var(--border)"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
              ))}

              {/* Area fill */}
              {chartCoords.areaPath && (
                <motion.path
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.6 }}
                  d={chartCoords.areaPath}
                  fill="url(#drivexChartArea)"
                />
              )}

              {/* Smooth line */}
              {chartCoords.linePath && (
                <motion.path
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.9, ease: 'easeOut' }}
                  d={chartCoords.linePath}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              )}

              {/* Data nodes + labels */}
              {chartCoords.points.map(({ x, y, pt }, idx) => {
                const isSelected = activePointIndex === idx;
                return (
                  <g
                    key={pt.date}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredDayIndex(idx)}
                    onMouseLeave={() => setHoveredDayIndex(null)}
                  >
                    {/* Invisible wide hit column */}
                    <rect x={x - 30} y={0} width={60} height={175} fill="transparent" />

                    {isSelected && (
                      <line
                        x1={x}
                        y1={15}
                        x2={x}
                        y2={155}
                        stroke="var(--accent)"
                        strokeOpacity="0.4"
                        strokeDasharray="3 3"
                      />
                    )}

                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 6 : 4}
                      fill={isSelected ? 'var(--accent)' : 'var(--sidebar)'}
                      stroke="var(--accent)"
                      strokeWidth="2.5"
                    />

                    <text
                      x={x}
                      y={174}
                      textAnchor="middle"
                      className={`text-[11px] font-bold uppercase ${
                        isSelected ? 'fill-drivex-accent' : 'fill-drivex-text-muted'
                      }`}
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </motion.div>

        {/* Fleet Readiness Ring Card (4 cols) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="lg:col-span-4 bg-drivex-card border border-drivex-border rounded-2xl p-6 shadow-sm flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base sm:text-lg font-black text-drivex-text uppercase tracking-wider flex items-center gap-2">
                <Zap size={16} className="text-drivex-accent" />
                Fleet Allocation
              </h2>
              <p className="text-xs text-drivex-text-muted">Live status across {fleetTotal} vehicles</p>
            </div>
            <button
              onClick={() => navigate('/admin/vehicles')}
              className="text-xs font-bold uppercase tracking-wider text-drivex-accent hover:underline flex items-center gap-1 cursor-pointer"
            >
              Inspect <ChevronRight size={14} />
            </button>
          </div>

          {/* Donut SVG */}
          <div className="flex items-center justify-center my-4 relative">
            <svg width="150" height="150" viewBox="0 0 140 140" className="-rotate-90">
              <circle
                cx="70"
                cy="70"
                r="54"
                fill="none"
                stroke="var(--border)"
                strokeWidth="12"
              />
              {donutSegments.map((seg) => (
                <circle
                  key={seg.label}
                  cx="70"
                  cy="70"
                  r={seg.radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="12"
                  strokeDasharray={`${seg.dash} ${seg.circumference}`}
                  strokeDashoffset={-seg.offset}
                  strokeLinecap="round"
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-black text-drivex-text">{readinessPct}%</span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-drivex-text-muted">
                Ready
              </span>
            </div>
          </div>

          {/* Legend Breakdown */}
          <div className="space-y-2.5 pt-2 border-t border-drivex-border/60">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-drivex-text font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-[#00E5FF]" />
                Available for Dispatch
              </span>
              <span className="font-black text-drivex-text">{stats.availableVehicles}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-drivex-text font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                Active / On Trip
              </span>
              <span className="font-black text-drivex-text">{stats.rentedVehicles}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-drivex-text font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                In Maintenance
              </span>
              <span className="font-black text-drivex-text">{stats.maintenanceVehicles}</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* 4. OPERATIONS FEED + TOP FLEET & COMMAND MATRIX */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">

        {/* Live Reservations & Dispatch Feed (7 cols) */}
        <div className="xl:col-span-7 bg-drivex-card border border-drivex-border rounded-2xl p-6 shadow-sm flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-black text-drivex-text uppercase tracking-wider flex items-center gap-2">
                <Sparkles size={16} className="text-drivex-accent" />
                Live Reservations Feed
              </h2>
              <p className="text-xs text-drivex-text-muted">Latest customer bookings synced from database</p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'pending', 'active', 'completed', 'cancelled'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setBookingFilter(tab)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    bookingFilter === tab
                      ? 'bg-drivex-accent text-drivex-text-inverse'
                      : 'bg-drivex-sidebar text-drivex-text-muted hover:text-drivex-text border border-drivex-border'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 flex-1">
            {filteredBookings.length > 0 ? (
              filteredBookings.map((booking: any) => {
                const status = (booking.booking_status || 'pending').toLowerCase();
                const isCompleted = status === 'completed';
                const isActive = status === 'active' || status === 'confirmed';
                const isCancelled = status === 'cancelled';

                return (
                  <div
                    key={booking.id}
                    onClick={() => navigate('/admin/bookings')}
                    className="p-4 rounded-xl bg-drivex-sidebar/70 hover:bg-drivex-card-hover border border-drivex-border hover:border-drivex-accent/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer group"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-14 h-12 rounded-lg overflow-hidden bg-black/40 border border-drivex-border shrink-0 flex items-center justify-center">
                        {booking.vehicle_image ? (
                          <img
                            src={booking.vehicle_image}
                            alt={`${booking.brand} ${booking.model}`}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <CarFront size={20} className="text-drivex-accent" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-mono font-bold text-drivex-accent">
                            {booking.booking_reference || `BK-${booking.id}`}
                          </span>
                          <span className="text-xs font-black text-drivex-text truncate">
                            {booking.brand} {booking.model}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-drivex-text-muted mt-0.5 flex-wrap">
                          <span className="font-semibold text-drivex-text/80">{booking.customer_name || 'Customer'}</span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin size={11} className="text-drivex-accent shrink-0" />
                            {booking.pickup_location || 'Main Hub'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        isCompleted
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : isActive
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : isCancelled
                              ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      }`}>
                        {isCompleted && <CheckCircle2 size={11} />}
                        {isActive && <Clock size={11} />}
                        {isCancelled && <XCircle size={11} />}
                        {!isCompleted && !isActive && !isCancelled && <Clock size={11} />}
                        {status}
                      </span>

                      <div className="text-right">
                        <span className="block text-sm font-black text-drivex-text">
                          LKR {parseFloat(booking.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                        <span className="block text-[10px] text-drivex-text-muted font-mono">
                          {booking.pickup_datetime ? new Date(booking.pickup_datetime).toLocaleDateString() : 'Scheduled'}
                        </span>
                      </div>

                      <ArrowUpRight size={16} className="text-drivex-text-muted group-hover:text-drivex-accent transition-colors hidden sm:block" />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-12 text-center border border-dashed border-drivex-border rounded-xl">
                <CalendarCheck size={28} className="mx-auto text-drivex-text-muted mb-2 opacity-60" />
                <p className="text-sm font-semibold text-drivex-text">No reservations match this filter</p>
                <p className="text-xs text-drivex-text-muted mt-1">
                  Bookings placed by customers will appear here in real time.
                </p>
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-drivex-border flex items-center justify-between">
            <span className="text-xs text-drivex-text-muted">
              Showing {filteredBookings.length} of {data.recentBookings.length} latest records
            </span>
            <button
              onClick={() => navigate('/admin/bookings')}
              className="text-xs font-black uppercase tracking-widest text-drivex-accent hover:text-drivex-text transition-colors flex items-center gap-1 cursor-pointer"
            >
              Manage All Bookings <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {/* Right Column: Top Vehicles + Quick Command + Maintenance Watch (5 cols) */}
        <div className="xl:col-span-5 space-y-6">

          {/* Top Revenue Fleet */}
          <div className="bg-drivex-card border border-drivex-border rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-black text-drivex-text uppercase tracking-wider flex items-center gap-2">
                <Award size={16} className="text-amber-400" />
                Top Performing Fleet
              </h2>
              <button
                onClick={() => navigate('/admin/reports')}
                className="text-[11px] font-bold uppercase tracking-wider text-drivex-accent hover:underline cursor-pointer"
              >
                Full Report
              </button>
            </div>

            <div className="space-y-3.5">
              {data.topVehicles && data.topVehicles.length > 0 ? (
                data.topVehicles.map((v: any, idx: number) => {
                  const rev = parseFloat(v.revenue || 0);
                  const pct = Math.min(100, Math.round((rev / maxTopRevenue) * 100));
                  return (
                    <div key={v.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-5 h-5 rounded-md bg-drivex-sidebar border border-drivex-border text-[10px] font-black text-drivex-accent flex items-center justify-center shrink-0">
                            #{idx + 1}
                          </span>
                          <span className="text-xs font-bold text-drivex-text truncate">
                            {v.brand} {v.model}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-xs font-black text-drivex-text">
                            LKR {rev.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                          </span>
                          <span className="text-[10px] text-drivex-text-muted ml-1.5">
                            ({v.bookingCount || 0} trips)
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 bg-drivex-sidebar rounded-full overflow-hidden border border-drivex-border/60">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-400 to-purple-500 rounded-full transition-all duration-700"
                          style={{ width: `${Math.max(rev > 0 ? 8 : 0, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-drivex-text-muted py-4 text-center">
                  Vehicle performance metrics will populate once bookings are recorded.
                </p>
              )}
            </div>
          </div>

          {/* Quick Command Matrix */}
          <div className="bg-drivex-sidebar border border-drivex-border rounded-2xl p-6 shadow-sm">
            <h2 className="text-base font-black text-drivex-text uppercase tracking-wider mb-4">
              Quick Command Matrix
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {quickCommands.map((cmd) => (
                <button
                  key={cmd.label}
                  onClick={() => navigate(cmd.path)}
                  className="p-3.5 bg-drivex-card hover:bg-drivex-card-hover border border-drivex-border hover:border-drivex-accent/50 rounded-xl text-left transition-all group cursor-pointer"
                >
                  <cmd.icon size={18} className={`${cmd.color} mb-2 group-hover:scale-110 transition-transform`} />
                  <p className="text-xs font-black text-drivex-text uppercase tracking-wider leading-tight">
                    {cmd.label}
                  </p>
                  <p className="text-[10px] text-drivex-text-muted mt-0.5 truncate">{cmd.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Maintenance Watch & System Health */}
          <div className="bg-drivex-card border border-drivex-border rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-drivex-text uppercase tracking-wider flex items-center gap-2">
                <Wrench size={15} className="text-amber-400" />
                Maintenance & System Watch
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <Database size={10} /> Online
              </span>
            </div>

            {data.maintenanceWatch && data.maintenanceWatch.length > 0 ? (
              <div className="space-y-2">
                {data.maintenanceWatch.map((m: any) => (
                  <div
                    key={m.id}
                    onClick={() => navigate('/admin/maintenance')}
                    className="p-3 rounded-xl bg-drivex-sidebar border border-drivex-border hover:border-amber-500/40 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-drivex-text truncate">
                        {m.brand} {m.model} ({m.registration_number})
                      </p>
                      <p className="text-[10px] text-drivex-text-muted uppercase tracking-wider">
                        {m.maintenance_type} • {m.start_date ? new Date(m.start_date).toLocaleDateString() : ''}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                      {m.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                  <span className="text-xs font-semibold text-drivex-text">
                    All fleet units cleared — no active service holds
                  </span>
                </div>
                <button
                  onClick={() => navigate('/admin/maintenance')}
                  className="text-[10px] font-bold uppercase text-drivex-accent hover:underline shrink-0 cursor-pointer"
                >
                  Schedule
                </button>
              </div>
            )}
          </div>

        </div>
      </div>

    </div>
  );
};
