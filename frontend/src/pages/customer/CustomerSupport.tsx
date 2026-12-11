import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LifeBuoy, Loader2, MessageCircle, Plus, Send, X } from 'lucide-react';
import { apiFetch } from '../../services/api';

type Message = { id: number; sender_id: number; is_admin: boolean; sender_name: string; message: string; created_at: string };
type Ticket = { id: number; booking_id: number | null; booking_reference?: string; subject: string; category: string; status: string; priority: string; updated_at: string; messages: Message[] };
type Booking = { id: number; booking_reference: string; brand?: string; model?: string; booking_status?: string };
const statusLabel: Record<string, string> = { open: 'Open', in_progress: 'In progress', waiting_customer: 'Waiting for reply', resolved: 'Resolved' };
const dateLabel = (date: string) => new Date(date).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export const CustomerSupport = () => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('booking');
  const [bookingId, setBookingId] = useState('');
  const [message, setMessage] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [ticketResponse, bookingResponse] = await Promise.all([apiFetch('/support/mine'), apiFetch('/bookings/my?limit=100')]);
      setTickets(ticketResponse.data || []);
      setBookings(bookingResponse.data || []);
      setSelectedId((current) => current && (ticketResponse.data || []).some((ticket: Ticket) => ticket.id === current) ? current : ticketResponse.data?.[0]?.id ?? null);
    } catch (err: any) { setError(err.message || 'Could not load your support requests.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const selected = tickets.find((ticket) => ticket.id === selectedId) || null;

  const submitTicket = async (event: React.FormEvent) => {
    event.preventDefault();
    setSending(true);
    setError('');
    try {
      const response = await apiFetch('/support', { method: 'POST', body: JSON.stringify({ subject, category, booking_id: bookingId ? Number(bookingId) : null, message }) });
      setShowNew(false);
      setSubject(''); setMessage(''); setBookingId(''); setCategory('booking');
      await load();
      if (response.data?.id) setSelectedId(response.data.id);
    } catch (err: any) { setError(err.message || 'Could not create your support request.'); }
    finally { setSending(false); }
  };

  const submitReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || !reply.trim()) return;
    setSending(true);
    setError('');
    try {
      await apiFetch(`/support/${selected.id}/messages`, { method: 'POST', body: JSON.stringify({ message: reply }) });
      setReply('');
      await load();
    } catch (err: any) { setError(err.message || 'Could not send your reply.'); }
    finally { setSending(false); }
  };

  return (
    <div className="space-y-6 pb-20 text-[var(--text)]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--accent)]"><LifeBuoy size={15} /> DriveX customer care</div><h1 className="text-2xl font-black italic uppercase tracking-wider sm:text-3xl">Support requests</h1><p className="mt-1 text-xs text-[var(--text-muted)] sm:text-sm">Send us a message and follow the conversation right here.</p></div><button onClick={() => { setError(''); setShowNew(true); }} className="flex w-fit items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-xs font-black uppercase tracking-wider text-[var(--text-inverse)]"><Plus size={15} /> New request</button></div>
      {error && <div role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-500">{error}</div>}
      <div className="grid min-h-[580px] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="border-b border-[var(--border)] lg:border-b-0 lg:border-r"><div className="border-b border-[var(--border)] p-4"><p className="text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">Your conversations</p></div><div className="max-h-[580px] overflow-y-auto">{loading ? <div className="flex items-center justify-center gap-2 py-12 text-xs text-[var(--text-muted)]"><Loader2 size={14} className="animate-spin" /> Loading</div> : tickets.map((ticket) => <button key={ticket.id} onClick={() => setSelectedId(ticket.id)} className={`w-full border-b border-[var(--border)] p-4 text-left transition ${selectedId === ticket.id ? 'bg-[var(--accent)]/5' : 'hover:bg-[var(--card-hover)]'}`}><div className="flex items-start justify-between gap-2"><p className="line-clamp-2 text-xs font-bold">{ticket.subject}</p><span className={`shrink-0 rounded-full px-2 py-0.5 text-[8px] font-bold uppercase ${ticket.status === 'resolved' ? 'bg-emerald-400/10 text-emerald-500' : 'bg-amber-400/10 text-amber-500'}`}>{statusLabel[ticket.status] || ticket.status}</span></div><p className="mt-1 text-[9px] text-[var(--text-muted)]">{ticket.booking_reference || 'General request'} · {ticket.category}</p><p className="mt-2 text-[8px] text-[var(--text-muted)]">Updated {dateLabel(ticket.updated_at)}</p></button>)}{!loading && tickets.length === 0 && <div className="px-5 py-12 text-center"><MessageCircle size={24} className="mx-auto mb-2 text-[var(--text-muted)]" /><p className="text-xs font-bold">No requests yet</p><p className="mt-1 text-[9px] text-[var(--text-muted)]">Use “New request” if you need help.</p></div>}</div></aside>
        <section className="flex min-h-[500px] flex-col">{selected ? <><div className="border-b border-[var(--border)] p-4 sm:p-5"><h2 className="font-black">{selected.subject}</h2><p className="mt-1 text-[10px] text-[var(--text-muted)]">{selected.booking_reference || 'General request'} · {selected.category} · {statusLabel[selected.status] || selected.status}</p></div><div className="flex-1 space-y-4 overflow-y-auto bg-[var(--bg)]/40 p-4 sm:p-5">{selected.messages.map((entry) => <div key={entry.id} className={`flex ${entry.is_admin ? 'justify-start' : 'justify-end'}`}><div className={`max-w-[88%] rounded-2xl border px-4 py-3 ${entry.is_admin ? 'border-[var(--accent)]/20 bg-[var(--accent)]/5' : 'border-[var(--border)] bg-[var(--card)]'}`}><div className="mb-1 flex items-center justify-between gap-5"><span className={`text-[9px] font-bold uppercase tracking-wider ${entry.is_admin ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}`}>{entry.is_admin ? 'DriveX support' : 'You'}</span><time className="text-[8px] text-[var(--text-muted)]">{dateLabel(entry.created_at)}</time></div><p className="whitespace-pre-wrap text-xs leading-relaxed">{entry.message}</p></div></div>)}</div><form onSubmit={submitReply} className="border-t border-[var(--border)] p-4"><div className="flex items-end gap-2"><textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={2} maxLength={5000} placeholder="Write a reply…" className="min-h-12 flex-1 resize-y rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs outline-none focus:border-[var(--accent)]" /><button disabled={sending || !reply.trim()} className="flex h-10 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-[9px] font-black uppercase tracking-wider text-[var(--text-inverse)] disabled:opacity-50">{sending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}Reply</button></div></form></> : <div className="flex flex-1 flex-col items-center justify-center p-8 text-center"><LifeBuoy size={34} className="mb-3 text-[var(--text-muted)]" /><p className="font-bold">How can we help?</p><p className="mt-1 text-xs text-[var(--text-muted)]">Create a request to start a conversation with our support team.</p><button onClick={() => setShowNew(true)} className="mt-4 rounded-lg border border-[var(--border)] px-4 py-2 text-[10px] font-bold uppercase tracking-wider">Create support request</button></div>}</section>
      </div>

      <AnimatePresence>{showNew && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"><motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="w-full max-w-lg rounded-t-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-2xl sm:rounded-2xl sm:p-6"><div className="mb-5 flex items-start justify-between"><div><p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[var(--accent)]">Customer care</p><h2 className="mt-1 text-xl font-black">New support request</h2></div><button type="button" onClick={() => setShowNew(false)} className="rounded-lg border border-[var(--border)] p-2 text-[var(--text-muted)]"><X size={16} /></button></div><form onSubmit={submitTicket} className="space-y-4"><label className="block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">Subject *</span><input required maxLength={180} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Briefly describe the issue" className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs outline-none focus:border-[var(--accent)]" /></label><div className="grid gap-4 sm:grid-cols-2"><label className="block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">Topic</span><select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs [color-scheme:dark]"><option value="booking">Booking</option><option value="payment">Payment</option><option value="vehicle">Vehicle</option><option value="driver">Driver</option><option value="other">Other</option></select></label><label className="block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">Related booking</span><select value={bookingId} onChange={(e) => setBookingId(e.target.value)} className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs [color-scheme:dark]"><option value="">No booking selected</option>{bookings.map((booking) => <option key={booking.id} value={booking.id}>{booking.booking_reference} · {booking.brand} {booking.model}</option>)}</select></label></div><label className="block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">How can we help? *</span><textarea required maxLength={5000} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Share the details so our team can help…" className="w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs outline-none focus:border-[var(--accent)]" /></label><div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4"><button type="button" onClick={() => setShowNew(false)} className="rounded-lg border border-[var(--border)] px-4 py-2 text-[10px] font-bold uppercase">Cancel</button><button disabled={sending} className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-[10px] font-black uppercase text-[var(--text-inverse)] disabled:opacity-50">{sending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}Submit request</button></div></form></motion.div></div>}</AnimatePresence>
    </div>
  );
};
