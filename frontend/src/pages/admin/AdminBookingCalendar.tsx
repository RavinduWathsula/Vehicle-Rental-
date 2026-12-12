import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle, ArrowLeft, ArrowRight, CalendarDays, CarFront, CheckCircle2,
  Clock3, RefreshCw, Users,
} from 'lucide-react';
import { apiFetch } from '../../services/api';

type Booking = {
  id: number;
  booking_reference?: string;
  vehicle_id: number;
  brand?: string;
  model?: string;
  registration_number?: string;
  customer_name?: string;
  pickup_datetime: string;
  return_datetime: string;
  booking_status?: string;
};

type Vehicle = {
  id: number;
  brand: string;
  model: string;
  registration_number?: string;
  status?: string;
};

const ACTIVE_STATUSES = new Set(['pending', 'confirmed', 'active']);
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const weekdayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const parseDate = (value?: string) => value ? new Date(value) : null;
const isSameDay = (a: Date, b: Date) => dateKey(a) === dateKey(b);
const formatTime = (value?: string) => {
  const date = parseDate(value);
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
};
const statusColor = (status = 'pending') => {
  if (status === 'confirmed') return 'border-violet-400/25 bg-violet-400/10 text-violet-300';
  if (status === 'active') return 'border-sky-400/25 bg-sky-400/10 text-sky-300';
  return 'border-amber-400/25 bg-amber-400/10 text-amber-300';
};

export const AdminBookingCalendar = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState(() => new Date());

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [bookingResponse, vehicleResponse] = await Promise.all([
        apiFetch('/admin/bookings?limit=1000'),
        apiFetch('/admin/vehicles?limit=1000'),
      ]);
      if (!bookingResponse.success) throw new Error('Could not load bookings.');
      if (!vehicleResponse.success) throw new Error('Could not load vehicles.');
      setBookings(bookingResponse.data || []);
      setVehicles(vehicleResponse.data || []);
    } catch (err) {
      console.error('Error loading booking calendar:', err);
      setError('Calendar data could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const activeBookings = useMemo(() => bookings.filter((booking) => ACTIVE_STATUSES.has((booking.booking_status || 'pending').toLowerCase())), [bookings]);
  const conflicts = useMemo(() => {
    const conflicted = new Set<number>();
    for (let i = 0; i < activeBookings.length; i += 1) {
      for (let j = i + 1; j < activeBookings.length; j += 1) {
        const first = activeBookings[i];
        const second = activeBookings[j];
        if (String(first.vehicle_id) !== String(second.vehicle_id)) continue;
        const firstStart = parseDate(first.pickup_datetime)?.getTime();
        const firstEnd = parseDate(first.return_datetime)?.getTime();
        const secondStart = parseDate(second.pickup_datetime)?.getTime();
        const secondEnd = parseDate(second.return_datetime)?.getTime();
        if (
          firstStart === undefined || firstEnd === undefined || secondStart === undefined || secondEnd === undefined ||
          !Number.isFinite(firstStart) || !Number.isFinite(firstEnd) ||
          !Number.isFinite(secondStart) || !Number.isFinite(secondEnd)
        ) continue;
        if (firstStart < secondEnd && secondStart < firstEnd) {
          conflicted.add(first.id);
          conflicted.add(second.id);
        }
      }
    }
    return conflicted;
  }, [activeBookings]);

  const calendarDays = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const mondayOffset = (first.getDay() + 6) % 7;
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - mondayOffset);
    return Array.from({ length: 42 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index));
  }, [month]);

  const selectedBookings = useMemo(() => activeBookings.filter((booking) => {
    const pickup = parseDate(booking.pickup_datetime);
    const ret = parseDate(booking.return_datetime);
    return pickup && ret && dateKey(selectedDay) >= dateKey(pickup) && dateKey(selectedDay) <= dateKey(ret);
  }).sort((a, b) => (parseDate(a.pickup_datetime)?.getTime() || 0) - (parseDate(b.pickup_datetime)?.getTime() || 0)), [activeBookings, selectedDay]);

  const availableVehicles = vehicles.filter((vehicle) => {
    const unavailableStatus = ['maintenance', 'unavailable', 'inactive', 'rented'].includes((vehicle.status || '').toLowerCase());
    const booked = selectedBookings.some((booking) => String(booking.vehicle_id) === String(vehicle.id));
    return !unavailableStatus && !booked;
  });

  const changeMonth = (direction: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + direction, 1);
    setMonth(next);
    setSelectedDay(next);
  };

  const selectDay = (day: Date) => {
    setSelectedDay(day);
    if (day.getMonth() !== month.getMonth() || day.getFullYear() !== month.getFullYear()) {
      setMonth(new Date(day.getFullYear(), day.getMonth(), 1));
    }
  };

  const monthBookings = activeBookings.filter((booking) => {
    const pickup = parseDate(booking.pickup_datetime);
    const ret = parseDate(booking.return_datetime);
    const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59).getTime();
    const monthStart = new Date(month.getFullYear(), month.getMonth(), 1).getTime();
    return pickup && ret && pickup.getTime() <= monthEnd && ret.getTime() >= monthStart;
  });

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-drivex-accent"><CalendarDays size={14} /> Operations / Schedule</div>
          <h1 className="text-2xl font-black italic uppercase tracking-wider text-drivex-text sm:text-3xl">Booking Calendar</h1>
          <p className="mt-1 text-xs text-drivex-text-muted sm:text-sm">A live view of fleet commitments, handovers, and vehicle availability.</p>
          <p className="mt-1 text-[10px] font-medium text-drivex-accent">Select any date to view that day’s schedule and available vehicles.</p>
        </div>
        <button onClick={loadData} className="flex w-fit items-center gap-2 rounded-lg border border-drivex-border bg-drivex-card px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-drivex-text transition hover:border-drivex-accent">
          <RefreshCw size={14} className={loading ? 'animate-spin text-drivex-accent' : ''} /> Refresh schedule
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-drivex-border bg-drivex-card p-4"><div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-[0.18em] text-drivex-text-muted">Reservations this month</span><CalendarDays size={17} className="text-drivex-accent" /></div><p className="mt-3 text-2xl font-black text-drivex-text">{monthBookings.length}</p><p className="mt-1 text-xs text-drivex-text-muted">Including bookings spanning this month</p></div>
        <div className="rounded-2xl border border-drivex-border bg-drivex-card p-4"><div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-[0.18em] text-drivex-text-muted">Available on selected day</span><CarFront size={17} className="text-emerald-400" /></div><p className="mt-3 text-2xl font-black text-drivex-text">{availableVehicles.length}<span className="ml-1 text-sm font-medium text-drivex-text-muted">/ {vehicles.length}</span></p><p className="mt-1 text-xs text-drivex-text-muted">Vehicles not assigned or in maintenance</p></div>
        <div className="rounded-2xl border border-drivex-border bg-drivex-card p-4"><div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-[0.18em] text-drivex-text-muted">Schedule conflicts</span><AlertTriangle size={17} className={conflicts.size ? 'text-rose-400' : 'text-emerald-400'} /></div><p className="mt-3 text-2xl font-black text-drivex-text">{conflicts.size}</p><p className="mt-1 text-xs text-drivex-text-muted">Overlapping active reservations</p></div>
      </div>

      {error && <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-400/20 bg-rose-400/5 p-4 text-sm text-rose-300"><span>{error}</span><button onClick={loadData} className="font-bold underline">Retry</button></div>}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,0.8fr)]">
        <section className="overflow-hidden rounded-2xl border border-drivex-border bg-drivex-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-drivex-border bg-drivex-sidebar/50 px-4 py-4 sm:px-6">
            <div><p className="text-lg font-black text-drivex-text">{monthNames[month.getMonth()]} <span className="text-drivex-accent">{month.getFullYear()}</span></p><p className="text-[10px] uppercase tracking-[0.16em] text-drivex-text-muted">Fleet schedule</p><p className="mt-1 text-[10px] font-semibold text-drivex-accent">Viewing {selectedDay.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}</p></div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-drivex-accent/30 bg-drivex-accent/[0.06] px-2.5 py-2 text-[9px] font-bold uppercase tracking-wider text-drivex-accent transition hover:border-drivex-accent/60">
                <CalendarDays size={14} />
                <span className="hidden sm:inline">Jump to date</span>
                <input
                  aria-label="Jump to date"
                  type="date"
                  value={dateKey(selectedDay)}
                  onChange={(event) => {
                    if (!event.target.value) return;
                    const [year, monthNumber, dayNumber] = event.target.value.split('-').map(Number);
                    selectDay(new Date(year, monthNumber - 1, dayNumber));
                  }}
                  className="w-[108px] cursor-pointer bg-transparent text-[10px] font-bold text-drivex-text outline-none [color-scheme:light] dark:[color-scheme:dark] sm:w-[124px]"
                />
              </label>
              <button aria-label="Previous month" onClick={() => changeMonth(-1)} className="rounded-lg border border-drivex-border p-2 text-drivex-text-muted hover:text-drivex-accent"><ArrowLeft size={16} /></button>
              <button onClick={() => { const today = new Date(); setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setSelectedDay(today); }} className="rounded-lg border border-drivex-border px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-drivex-text-muted hover:border-drivex-accent hover:text-drivex-text">Today</button>
              <button aria-label="Next month" onClick={() => changeMonth(1)} className="rounded-lg border border-drivex-border p-2 text-drivex-text-muted hover:text-drivex-accent"><ArrowRight size={16} /></button>
            </div>
          </div>
          <div className="grid grid-cols-7 border-b border-drivex-border bg-drivex-sidebar/30">{weekdayNames.map((day) => <div key={day} className="py-3 text-center text-[9px] font-bold uppercase tracking-widest text-drivex-text-muted sm:text-[10px]">{day}</div>)}</div>
          <div className="grid grid-cols-7">
            {calendarDays.map((day, index) => {
              const daily = activeBookings.filter((booking) => {
                const pickup = parseDate(booking.pickup_datetime);
                const ret = parseDate(booking.return_datetime);
                return pickup && ret && dateKey(day) >= dateKey(pickup) && dateKey(day) <= dateKey(ret);
              });
              const inMonth = day.getMonth() === month.getMonth();
              const today = isSameDay(day, new Date());
              const selected = isSameDay(day, selectedDay);
              const hasConflict = daily.some((booking) => conflicts.has(booking.id));
              return <button key={`${dateKey(day)}-${index}`} type="button" onClick={() => selectDay(day)} aria-pressed={selected} aria-label={`${day.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}${daily.length ? `, ${daily.length} active booking${daily.length === 1 ? '' : 's'}` : ', no active bookings'}`} title="Select date" className={`group relative min-h-[74px] border-b border-r border-drivex-border/70 p-1.5 text-left transition sm:min-h-[104px] sm:p-2.5 ${selected ? 'z-[1] bg-drivex-accent/[0.12] ring-2 ring-inset ring-drivex-accent shadow-[inset_0_0_20px_rgba(0,229,255,0.08)]' : 'hover:bg-drivex-sidebar/60'} ${!inMonth ? 'opacity-35' : ''}`}>
                <span className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-xs font-black transition ${selected ? 'bg-drivex-accent text-drivex-text-inverse shadow-[0_0_12px_rgba(0,229,255,0.35)]' : today ? 'border border-drivex-accent/60 text-drivex-accent' : 'text-drivex-text'}`}>{day.getDate()}</span>
                {hasConflict && <span className="absolute right-1.5 top-2 text-rose-400" title="Overlapping bookings"><AlertTriangle size={12} /></span>}
                <div className="mt-1 space-y-1">{daily.slice(0, 2).map((booking) => <div key={booking.id} className={`truncate rounded border px-1 py-0.5 text-[8px] font-bold sm:px-1.5 sm:text-[9px] ${statusColor((booking.booking_status || 'pending').toLowerCase())}`}>{booking.brand} {booking.model}</div>)}{daily.length > 2 && <p className="px-1 text-[8px] font-bold text-drivex-text-muted">+{daily.length - 2} more</p>}</div>
              </button>;
            })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-drivex-border px-4 py-3 text-[9px] font-bold uppercase tracking-wider text-drivex-text-muted"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-amber-400" /> Pending</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-violet-400" /> Confirmed</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-sky-400" /> Active</span><span className="flex items-center gap-1.5"><AlertTriangle size={11} className="text-rose-400" /> Conflict</span></div>
        </section>

        <aside className="space-y-5">
          <section className="overflow-hidden rounded-2xl border border-drivex-border bg-drivex-card">
            <div className="flex items-center justify-between border-b border-drivex-border px-5 py-4"><div><h2 className="font-black text-drivex-text">Daily handovers</h2><p className="mt-0.5 text-xs text-drivex-text-muted">{selectedDay.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</p></div><span className="rounded-full bg-drivex-sidebar px-2.5 py-1 text-xs font-bold text-drivex-text">{selectedBookings.length}</span></div>
            <div className="max-h-[390px] space-y-3 overflow-y-auto p-4">
              {loading ? <div className="flex items-center justify-center gap-2 py-10 text-sm text-drivex-text-muted"><RefreshCw size={15} className="animate-spin" /> Loading schedule</div> : selectedBookings.length === 0 ? <div className="py-9 text-center"><CheckCircle2 size={26} className="mx-auto mb-2 text-emerald-400" /><p className="text-sm font-bold text-drivex-text">Clear schedule</p><p className="mt-1 text-xs text-drivex-text-muted">No active reservations on this day.</p></div> : selectedBookings.map((booking) => <motion.div key={booking.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border p-3 ${conflicts.has(booking.id) ? 'border-rose-400/40 bg-rose-400/[0.04]' : 'border-drivex-border bg-drivex-sidebar/30'}`}>
                <div className="flex items-start justify-between gap-2"><div><p className="text-xs font-black text-drivex-text">{booking.brand} {booking.model}</p><p className="mt-0.5 text-[10px] text-drivex-text-muted">{booking.registration_number || `Vehicle #${booking.vehicle_id}`}</p></div><span className={`rounded border px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider ${statusColor((booking.booking_status || 'pending').toLowerCase())}`}>{booking.booking_status || 'pending'}</span></div>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-drivex-border/70 pt-2.5"><div><p className="text-[8px] font-bold uppercase tracking-widest text-drivex-text-muted">Pickup</p><p className="mt-1 flex items-center gap-1 text-[10px] font-bold text-drivex-text"><Clock3 size={11} className="text-drivex-accent" />{formatTime(booking.pickup_datetime)} · {parseDate(booking.pickup_datetime)?.toLocaleDateString([], { month: 'short', day: 'numeric' })}</p></div><div><p className="text-[8px] font-bold uppercase tracking-widest text-drivex-text-muted">Return</p><p className="mt-1 flex items-center gap-1 text-[10px] font-bold text-drivex-text"><Clock3 size={11} className="text-drivex-accent" />{formatTime(booking.return_datetime)} · {parseDate(booking.return_datetime)?.toLocaleDateString([], { month: 'short', day: 'numeric' })}</p></div></div>
                <div className="mt-2 flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 truncate text-[10px] text-drivex-text-muted"><Users size={11} />{booking.customer_name || 'Customer'}</span><span className="shrink-0 font-mono text-[9px] text-drivex-text-muted">{booking.booking_reference || `BK-${booking.id}`}</span></div>
                {conflicts.has(booking.id) && <p className="mt-2 flex items-center gap-1.5 text-[9px] font-bold text-rose-300"><AlertTriangle size={11} /> Vehicle has an overlapping reservation</p>}
              </motion.div>)}
            </div>
          </section>
          <section className="rounded-2xl border border-drivex-border bg-drivex-card p-5"><div className="mb-3 flex items-center justify-between"><div><h2 className="font-black text-drivex-text">Fleet availability</h2><p className="mt-0.5 text-xs text-drivex-text-muted">On {selectedDay.toLocaleDateString([], { month: 'short', day: 'numeric' })}</p></div><CarFront size={18} className="text-drivex-accent" /></div><div className="max-h-[390px] space-y-2 overflow-y-auto">{loading ? <p className="py-4 text-center text-xs text-drivex-text-muted">Loading fleet…</p> : vehicles.length === 0 ? <p className="py-4 text-center text-xs text-drivex-text-muted">No vehicles available.</p> : vehicles.map((vehicle) => {
            const booked = selectedBookings.some((booking) => String(booking.vehicle_id) === String(vehicle.id));
            const maintenance = ['maintenance', 'unavailable', 'inactive', 'rented'].includes((vehicle.status || '').toLowerCase());
            const available = !booked && !maintenance;
            return <div key={vehicle.id} className="flex items-center justify-between gap-2 rounded-lg border border-drivex-border/70 px-3 py-2"><div className="min-w-0"><p className="truncate text-xs font-bold text-drivex-text">{vehicle.brand} {vehicle.model}</p><p className="text-[9px] text-drivex-text-muted">{vehicle.registration_number || `Vehicle #${vehicle.id}`}</p></div><span className={`shrink-0 rounded-full px-2 py-1 text-[8px] font-bold uppercase tracking-wider ${available ? 'bg-emerald-400/10 text-emerald-300' : 'bg-amber-400/10 text-amber-300'}`}>{available ? 'Available' : maintenance ? 'Service' : 'Booked'}</span></div>;
          })}</div></section>
        </aside>
      </div>
    </div>
  );
};
