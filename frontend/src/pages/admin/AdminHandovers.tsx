import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowDownToLine, Camera, Check, CheckCircle2, Clock3, Fuel, Gauge, ImagePlus, Loader2, RefreshCw, Search, X, XCircle } from 'lucide-react';
import { apiFetch } from '../../services/api';

type Checklist = {
  id: number;
  mileage: number;
  fuel_level: number;
  condition_rating: string;
  notes: string;
  photos: string[];
  actual_datetime: string;
  is_late: boolean;
  late_minutes: number;
};

type Booking = {
  id: number;
  booking_reference: string;
  booking_status: string;
  pickup_datetime: string;
  return_datetime: string;
  vehicle_id: number;
  brand: string;
  model: string;
  registration_number: string;
  customer_name: string;
  checklists: { pickup?: Checklist; return?: Checklist };
};

type CheckType = 'pickup' | 'return';
type FormState = { mileage: string; fuel_level: number; condition_rating: string; notes: string; photos: string[]; actual_datetime: string };

const conditionOptions = [
  { value: 'excellent', label: 'Excellent', dot: 'bg-emerald-400' },
  { value: 'good', label: 'Good', dot: 'bg-sky-400' },
  { value: 'fair', label: 'Fair', dot: 'bg-amber-400' },
  { value: 'damaged', label: 'Damage found', dot: 'bg-rose-400' },
];
const toLocalInput = (date = new Date()) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};
const fmtDate = (value: string) => new Date(value).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export const AdminHandovers = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'due' | 'complete' | 'late'>('all');
  const [selected, setSelected] = useState<Booking | null>(null);
  const [checkType, setCheckType] = useState<CheckType>('pickup');
  const [form, setForm] = useState<FormState>({ mileage: '', fuel_level: 100, condition_rating: 'good', notes: '', photos: [], actual_datetime: toLocalInput() });

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await apiFetch('/admin/checklists');
      if (!response.success) throw new Error('Unable to load checklists.');
      setBookings(response.data || []);
    } catch (error: any) {
      setLoadError(error.message || 'Unable to load checklists.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const summary = useMemo(() => {
    const allChecks = bookings.flatMap((booking) => Object.values(booking.checklists || {}).filter(Boolean) as Checklist[]);
    return {
      due: bookings.reduce((total, booking) => total + Number(!booking.checklists?.pickup) + Number(!booking.checklists?.return), 0),
      complete: allChecks.length,
      late: allChecks.filter((check) => check.is_late).length,
      damage: allChecks.filter((check) => check.condition_rating === 'damaged').length,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => bookings.filter((booking) => {
    const term = search.toLowerCase();
    const matchesSearch = [booking.booking_reference, booking.customer_name, booking.brand, booking.model, booking.registration_number].some((value) => value?.toLowerCase().includes(term));
    const pickup = booking.checklists?.pickup;
    const ret = booking.checklists?.return;
    const hasLate = Boolean(pickup?.is_late || ret?.is_late);
    const allDone = Boolean(pickup && ret);
    const matchesFilter = filter === 'all' || (filter === 'due' && !allDone) || (filter === 'complete' && allDone) || (filter === 'late' && hasLate);
    return matchesSearch && matchesFilter;
  }), [bookings, filter, search]);

  const openForm = (booking: Booking, type: CheckType) => {
    const existing = booking.checklists?.[type];
    const scheduled = new Date(type === 'pickup' ? booking.pickup_datetime : booking.return_datetime);
    setSelected(booking);
    setCheckType(type);
    setSaveError('');
    setForm({
      mileage: existing ? String(existing.mileage) : '',
      fuel_level: existing ? Number(existing.fuel_level) : 100,
      condition_rating: existing?.condition_rating || 'good',
      notes: existing?.notes || '',
      photos: existing?.photos || [],
      actual_datetime: existing ? toLocalInput(new Date(existing.actual_datetime)) : toLocalInput(Number.isNaN(scheduled.getTime()) ? new Date() : scheduled),
    });
  };

  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    const picked = Array.from(files);
    if (form.photos.length + picked.length > 5) { setSaveError('You can attach up to five photos.'); return; }
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (picked.some((file) => !allowed.includes(file.type) || file.size > 1_400_000)) { setSaveError('Use JPEG, PNG, or WebP photos under 1.4 MB each.'); return; }
    try {
      const encoded = await Promise.all(picked.map((file) => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read one of the selected photos.'));
        reader.readAsDataURL(file);
      })));
      setSaveError('');
      setForm((current) => ({ ...current, photos: [...current.photos, ...encoded] }));
    } catch (error: any) { setSaveError(error.message); }
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    setSaveError('');
    try {
      await apiFetch(`/admin/bookings/${selected.id}/checklists`, {
        method: 'POST',
        body: JSON.stringify({ ...form, check_type: checkType, mileage: Number(form.mileage), actual_datetime: new Date(form.actual_datetime).toISOString() }),
      });
      setSelected(null);
      await load();
    } catch (error: any) {
      setSaveError(error.message || 'Could not save the checklist.');
    } finally { setSaving(false); }
  };

  const expectedReturn = selected ? new Date(selected.return_datetime).getTime() : 0;
  const actualReturn = new Date(form.actual_datetime).getTime();
  const lateByMinutes = checkType === 'return' && expectedReturn && actualReturn > expectedReturn ? Math.floor((actualReturn - expectedReturn) / 60000) : 0;

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-drivex-accent"><ArrowDownToLine size={14} /> Fleet operations / Handover</div><h1 className="text-2xl font-black italic uppercase tracking-wider text-drivex-text sm:text-3xl">Pickup & Return Checks</h1><p className="mt-1 text-xs text-drivex-text-muted sm:text-sm">Capture vehicle condition at every handover and keep a clear record for each rental.</p></div>
        <button onClick={load} className="flex w-fit items-center gap-2 rounded-lg border border-drivex-border bg-drivex-card px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-drivex-text transition hover:border-drivex-accent"><RefreshCw size={14} className={loading ? 'animate-spin text-drivex-accent' : ''} /> Refresh checks</button>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <SummaryCard title="Checks to complete" value={summary.due} caption="Pickup and return records missing" icon={<Clock3 size={17} />} tone="amber" />
        <SummaryCard title="Checks recorded" value={summary.complete} caption="Saved handover records" icon={<CheckCircle2 size={17} />} tone="emerald" />
        <SummaryCard title="Late returns" value={summary.late} caption="Returned after scheduled time" icon={<AlertTriangle size={17} />} tone="rose" />
        <SummaryCard title="Damage reported" value={summary.damage} caption="Condition marked as damaged" icon={<Camera size={17} />} tone="violet" />
      </div>

      <section className="overflow-hidden rounded-2xl border border-drivex-border bg-drivex-card shadow-sm">
        <div className="flex flex-col gap-3 border-b border-drivex-border bg-drivex-sidebar/40 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-drivex-text-muted" size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search booking, customer, or vehicle" className="w-full rounded-lg border border-drivex-border bg-drivex-card py-2.5 pl-9 pr-3 text-xs text-drivex-text outline-none focus:border-drivex-accent" /></div>
          <div className="flex gap-1 overflow-x-auto rounded-lg border border-drivex-border bg-drivex-card p-1">{([['all', 'All rentals'], ['due', 'To do'], ['complete', 'Complete'], ['late', 'Late']] as const).map(([value, label]) => <button key={value} onClick={() => setFilter(value)} className={`whitespace-nowrap rounded-md px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider transition ${filter === value ? 'bg-drivex-accent text-drivex-text-inverse' : 'text-drivex-text-muted hover:text-drivex-text'}`}>{label}</button>)}</div>
        </div>
        {loadError && <div role="alert" className="m-4 flex items-center justify-between rounded-xl border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-300"><span>{loadError}</span><button onClick={load} className="font-bold underline">Retry</button></div>}
        {loading ? <div className="flex items-center justify-center gap-2 py-16 text-sm text-drivex-text-muted"><Loader2 size={16} className="animate-spin" /> Loading handovers…</div> : filteredBookings.length === 0 ? <div className="py-16 text-center"><CheckCircle2 size={30} className="mx-auto mb-3 text-drivex-text-muted" /><p className="font-bold text-drivex-text">No rentals match this view</p><p className="mt-1 text-xs text-drivex-text-muted">Confirmed and active rentals appear here.</p></div> : <div className="divide-y divide-drivex-border">
          {filteredBookings.map((booking) => <article key={booking.id} className="p-4 transition hover:bg-drivex-sidebar/20 sm:p-5">
            <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
              <div className="flex min-w-0 items-start gap-3"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-drivex-accent/20 bg-drivex-accent/10 text-drivex-accent"><Camera size={18} /></div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="font-black text-drivex-text">{booking.brand} {booking.model}</h2><span className="rounded border border-drivex-border px-1.5 py-0.5 font-mono text-[9px] text-drivex-text-muted">{booking.registration_number}</span><span className="font-mono text-[9px] text-drivex-accent">{booking.booking_reference}</span></div><p className="mt-1 text-xs text-drivex-text-muted">{booking.customer_name} <span className="mx-1.5 text-drivex-border">•</span> {new Date(booking.pickup_datetime).toLocaleDateString([], { month: 'short', day: 'numeric' })} – {new Date(booking.return_datetime).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</p></div></div>
              <div className="grid grid-cols-2 gap-2 sm:min-w-[340px]">
                {(['pickup', 'return'] as const).map((type) => { const saved = booking.checklists?.[type]; return <button key={type} onClick={() => openForm(booking, type)} className={`flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition ${saved ? 'border-emerald-400/20 bg-emerald-400/[0.04] hover:border-emerald-400/50' : 'border-dashed border-drivex-border bg-drivex-sidebar/20 hover:border-drivex-accent/50'}`}><span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${saved ? 'bg-emerald-400/10 text-emerald-300' : 'bg-drivex-sidebar text-drivex-text-muted'}`}>{saved ? <Check size={14} /> : <Camera size={13} />}</span><span className="min-w-0 flex-1"><span className="block text-[9px] font-black uppercase tracking-wider text-drivex-text">{type === 'pickup' ? 'Pickup check' : 'Return check'}</span><span className="mt-0.5 block truncate text-[9px] text-drivex-text-muted">{saved ? `${Number(saved.mileage).toLocaleString()} km · ${saved.fuel_level}% fuel` : `Due · ${fmtDate(type === 'pickup' ? booking.pickup_datetime : booking.return_datetime)}`}</span></span>{saved?.is_late && <AlertTriangle size={13} className="shrink-0 text-rose-400" />}{saved?.condition_rating === 'damaged' && <XCircle size={13} className="shrink-0 text-rose-400" />}</button>; })}
              </div>
            </div>
            {(booking.checklists?.pickup?.condition_rating === 'damaged' || booking.checklists?.return?.condition_rating === 'damaged' || booking.checklists?.return?.is_late) && <div className="mt-3 flex flex-wrap gap-2 pl-14">{booking.checklists?.pickup?.condition_rating === 'damaged' || booking.checklists?.return?.condition_rating === 'damaged' ? <span className="rounded-full border border-rose-400/20 bg-rose-400/5 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-rose-300"><AlertTriangle size={10} className="mr-1 inline" />Damage flagged</span> : null}{booking.checklists?.return?.is_late && <span className="rounded-full border border-amber-400/20 bg-amber-400/5 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-amber-300"><Clock3 size={10} className="mr-1 inline" />Returned {booking.checklists.return.late_minutes} min late</span>}</div>}
          </article>)}
        </div>}
      </section>

      <AnimatePresence>
        {selected && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setSelected(null); }}>
          <motion.div initial={{ opacity: 0, y: 20, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12 }} className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-drivex-border bg-drivex-card shadow-2xl sm:rounded-2xl">
            <div className="flex items-start justify-between border-b border-drivex-border bg-drivex-sidebar/50 px-5 py-4 sm:px-6"><div><div className="mb-1 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-drivex-accent"><Camera size={12} /> {selected.booking_reference} / Vehicle handover</div><h2 className="text-lg font-black text-drivex-text">{checkType === 'pickup' ? 'Pickup inspection' : 'Return inspection'}</h2><p className="mt-1 text-xs text-drivex-text-muted">{selected.brand} {selected.model} · {selected.registration_number}</p></div><button onClick={() => setSelected(null)} disabled={saving} className="rounded-lg border border-drivex-border p-2 text-drivex-text-muted hover:text-drivex-text" aria-label="Close"><X size={17} /></button></div>
            <form onSubmit={save} className="overflow-y-auto px-5 py-5 sm:px-6">
              <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-drivex-border bg-drivex-sidebar/30 p-1">{(['pickup', 'return'] as const).map((type) => <button key={type} type="button" onClick={() => openForm(selected, type)} className={`rounded-lg py-2.5 text-[10px] font-black uppercase tracking-wider transition ${checkType === type ? 'bg-drivex-accent text-drivex-text-inverse shadow' : 'text-drivex-text-muted hover:text-drivex-text'}`}>{type} inspection {selected.checklists?.[type] && <Check size={12} className="ml-1 inline" />}</button>)}</div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block"><span className="mb-1.5 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-drivex-text-muted"><Gauge size={12} /> Odometer · km *</span><input required type="number" min="0" step="1" value={form.mileage} onChange={(e) => setForm({ ...form, mileage: e.target.value })} placeholder="e.g. 42,850" className="w-full rounded-lg border border-drivex-border bg-drivex-sidebar/30 px-3 py-2.5 text-sm text-drivex-text outline-none focus:border-drivex-accent" /></label>
                <label className="block"><span className="mb-1.5 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-drivex-text-muted"><Clock3 size={12} /> Actual handover time *</span><input required type="datetime-local" value={form.actual_datetime} onChange={(e) => setForm({ ...form, actual_datetime: e.target.value })} className="w-full rounded-lg border border-drivex-border bg-drivex-sidebar/30 px-3 py-2.5 text-sm text-drivex-text outline-none [color-scheme:dark] focus:border-drivex-accent" /></label>
              </div>
              <div className="mt-5 rounded-xl border border-drivex-border bg-drivex-sidebar/20 p-4"><div className="mb-3 flex items-center justify-between"><span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-drivex-text-muted"><Fuel size={12} /> Fuel level</span><span className="text-sm font-black text-drivex-accent">{form.fuel_level}%</span></div><input type="range" min="0" max="100" step="5" value={form.fuel_level} onChange={(e) => setForm({ ...form, fuel_level: Number(e.target.value) })} className="w-full accent-cyan-400" /><div className="mt-1 flex justify-between text-[8px] uppercase tracking-wider text-drivex-text-muted"><span>Empty</span><span>¼</span><span>½</span><span>¾</span><span>Full</span></div></div>
              <fieldset className="mt-5"><legend className="mb-2 text-[9px] font-bold uppercase tracking-widest text-drivex-text-muted">Vehicle condition *</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{conditionOptions.map((option) => <button type="button" key={option.value} onClick={() => setForm({ ...form, condition_rating: option.value })} className={`flex items-center justify-center gap-2 rounded-lg border px-2 py-2.5 text-[9px] font-bold transition ${form.condition_rating === option.value ? 'border-drivex-accent/60 bg-drivex-accent/10 text-drivex-text' : 'border-drivex-border text-drivex-text-muted hover:border-drivex-border/80'}`}><i className={`h-2 w-2 rounded-full ${option.dot}`} />{option.label}</button>)}</div></fieldset>
              <label className="mt-5 block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-widest text-drivex-text-muted">Condition notes {form.condition_rating === 'damaged' ? '· Describe the damage' : ''}</span><textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder={form.condition_rating === 'damaged' ? 'Describe the damage and where it is located…' : 'Note existing marks, interior condition, or anything the next team should know…'} className="w-full resize-y rounded-lg border border-drivex-border bg-drivex-sidebar/30 px-3 py-2.5 text-xs text-drivex-text outline-none placeholder:text-drivex-text-muted/60 focus:border-drivex-accent" /></label>
              <div className="mt-5"><div className="mb-2 flex items-center justify-between"><span className="text-[9px] font-bold uppercase tracking-widest text-drivex-text-muted">Condition photos <span className="font-normal normal-case tracking-normal">({form.photos.length}/5)</span></span><label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-drivex-border px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-wider text-drivex-text hover:border-drivex-accent"><ImagePlus size={13} /> Add photos<input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => { addPhotos(e.target.files); e.currentTarget.value = ''; }} /></label></div><div className="grid grid-cols-5 gap-2">{form.photos.map((photo, index) => <div key={`${index}-${photo.slice(-16)}`} className="group relative aspect-square overflow-hidden rounded-lg border border-drivex-border"><img src={photo} alt={`Vehicle condition ${index + 1}`} className="h-full w-full object-cover" /><button type="button" onClick={() => setForm({ ...form, photos: form.photos.filter((_, i) => i !== index) })} className="absolute right-1 top-1 rounded-full bg-black/75 p-1 text-white opacity-100 sm:opacity-0 sm:transition group-hover:opacity-100" aria-label="Remove photo"><X size={11} /></button></div>)}{form.photos.length === 0 && <label className="col-span-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-drivex-border py-5 text-drivex-text-muted transition hover:border-drivex-accent/50"><ImagePlus size={18} /><span className="mt-1 text-[9px]">Add photos to document the vehicle condition</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => { addPhotos(e.target.files); e.currentTarget.value = ''; }} /></label>}</div></div>
              {lateByMinutes > 0 && <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-xs text-amber-200"><AlertTriangle size={15} className="mt-0.5 shrink-0" /><span>This return is <strong>{lateByMinutes} minutes late</strong>. The late flag will be saved with this record.</span></div>}
              {saveError && <div role="alert" className="mt-4 rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-300">{saveError}</div>}
              <div className="mt-6 flex flex-col-reverse gap-2 border-t border-drivex-border pt-4 sm:flex-row sm:justify-between"><p className="self-center text-[9px] text-drivex-text-muted">Checklist changes are saved to the rental record.</p><div className="flex justify-end gap-2"><button type="button" onClick={() => setSelected(null)} disabled={saving} className="rounded-lg border border-drivex-border px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-drivex-text-muted hover:text-drivex-text">Cancel</button><button type="submit" disabled={saving} className="flex items-center justify-center gap-2 rounded-lg bg-drivex-accent px-4 py-2.5 text-[10px] font-black uppercase tracking-wider text-drivex-text-inverse shadow-lg shadow-drivex-accent/10 hover:bg-drivex-accent-hover disabled:opacity-60">{saving ? <><Loader2 size={14} className="animate-spin" /> Saving</> : <><Check size={14} /> Save {checkType} check</>}</button></div></div>
            </form>
          </motion.div>
        </div>}
      </AnimatePresence>
    </div>
  );
};

const SummaryCard = ({ title, value, caption, icon, tone }: { title: string; value: number; caption: string; icon: React.ReactNode; tone: 'amber' | 'emerald' | 'rose' | 'violet' }) => {
  const styles = { amber: 'text-amber-300 bg-amber-400/10', emerald: 'text-emerald-300 bg-emerald-400/10', rose: 'text-rose-300 bg-rose-400/10', violet: 'text-violet-300 bg-violet-400/10' };
  return <div className="rounded-2xl border border-drivex-border bg-drivex-card p-4 sm:p-5"><div className="flex items-start justify-between"><span className="text-[9px] font-bold uppercase tracking-[0.16em] text-drivex-text-muted">{title}</span><span className={`rounded-lg p-2 ${styles[tone]}`}>{icon}</span></div><p className="mt-2 text-2xl font-black text-drivex-text">{value}</p><p className="mt-1 text-[9px] text-drivex-text-muted">{caption}</p></div>;
};
