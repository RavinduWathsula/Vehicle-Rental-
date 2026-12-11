import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Check, CheckCircle2, Clock3, MessageCircle, MessageSquareText, RefreshCw, Reply, Search, Send, ShieldCheck, Star, ThumbsUp, X, XCircle } from 'lucide-react';
import { apiFetch } from '../../services/api';

type SupportMessage = { id: number; sender_id: number; is_admin: boolean; sender_name: string; message: string; created_at: string };
type Ticket = { id: number; booking_id: number | null; booking_reference?: string; subject: string; category: string; priority: string; status: string; customer_name: string; customer_email: string; brand?: string; model?: string; updated_at: string; messages: SupportMessage[] };
type Review = { id: number; rating: number; comment: string; status: string; admin_response?: string | null; responded_at?: string | null; customer_name: string; customer_email: string; brand: string; model: string; booking_reference: string; created_at: string };

const dateLabel = (date: string) => new Date(date).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const statusLabels: Record<string, string> = { open: 'Open', in_progress: 'In progress', waiting_customer: 'Waiting for customer', resolved: 'Resolved' };

export const AdminCustomerCare = () => {
  const [tab, setTab] = useState<'support' | 'reviews'>('support');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [ticketFilter, setTicketFilter] = useState('all');
  const [reviewFilter, setReviewFilter] = useState('all');
  const [activeTicketId, setActiveTicketId] = useState<number | null>(null);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [savingReview, setSavingReview] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [ticketResponse, reviewResponse] = await Promise.all([apiFetch('/admin/support'), apiFetch('/admin/reviews')]);
      setTickets(ticketResponse.data || []);
      setReviews(reviewResponse.data || []);
      setActiveTicketId((current) => current && (ticketResponse.data || []).some((ticket: Ticket) => ticket.id === current) ? current : ticketResponse.data?.[0]?.id ?? null);
    } catch (err: any) { setError(err.message || 'Could not load customer care data.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const activeTicket = tickets.find((ticket) => ticket.id === activeTicketId) || null;
  const filteredTickets = useMemo(() => tickets.filter((ticket) => {
    const text = `${ticket.subject} ${ticket.customer_name} ${ticket.customer_email} ${ticket.booking_reference || ''}`.toLowerCase();
    return text.includes(search.toLowerCase()) && (ticketFilter === 'all' || ticket.status === ticketFilter);
  }), [tickets, search, ticketFilter]);
  const filteredReviews = useMemo(() => reviews.filter((review) => {
    const text = `${review.customer_name} ${review.brand} ${review.model} ${review.comment || ''} ${review.booking_reference}`.toLowerCase();
    return text.includes(search.toLowerCase()) && (reviewFilter === 'all' || review.status === reviewFilter);
  }), [reviews, search, reviewFilter]);
  const openTickets = tickets.filter((ticket) => ticket.status !== 'resolved').length;
  const pendingReviews = reviews.filter((review) => review.status === 'pending').length;

  const sendReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeTicket || !reply.trim()) return;
    setSending(true);
    setActionError('');
    try {
      await apiFetch(`/admin/support/${activeTicket.id}/messages`, { method: 'POST', body: JSON.stringify({ message: reply }) });
      setReply('');
      await load();
    } catch (err: any) { setActionError(err.message || 'Could not send reply.'); }
    finally { setSending(false); }
  };

  const updateTicket = async (ticket: Ticket, changes: { status?: string; priority?: string }) => {
    setActionError('');
    try {
      await apiFetch(`/admin/support/${ticket.id}`, { method: 'PUT', body: JSON.stringify(changes) });
      await load();
    } catch (err: any) { setActionError(err.message || 'Could not update the support request.'); }
  };

  const updateReview = async (review: Review, changes: { status?: string; admin_response?: string }) => {
    setSavingReview(review.id);
    setActionError('');
    try {
      await apiFetch(`/admin/reviews/${review.id}`, { method: 'PUT', body: JSON.stringify(changes) });
      await load();
    } catch (err: any) { setActionError(err.message || 'Could not update the review.'); }
    finally { setSavingReview(null); }
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-drivex-accent"><MessageCircle size={14} /> Customer experience / Care desk</div><h1 className="text-2xl font-black italic uppercase tracking-wider text-drivex-text sm:text-3xl">Customer Care</h1><p className="mt-1 text-xs text-drivex-text-muted sm:text-sm">Answer customer requests and manage the public review queue.</p></div><button onClick={load} className="flex w-fit items-center gap-2 rounded-lg border border-drivex-border bg-drivex-card px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-drivex-text hover:border-drivex-accent"><RefreshCw size={14} className={loading ? 'animate-spin text-drivex-accent' : ''} /> Refresh inbox</button></div>

      <div className="grid grid-cols-2 gap-3"><Metric label="Unresolved requests" value={openTickets} icon={<MessageSquareText size={17} />} tone="cyan" /><Metric label="Reviews to moderate" value={pendingReviews} icon={<Star size={17} />} tone="amber" /></div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-drivex-border"><div className="flex gap-5">{([['support', 'Support inbox', <MessageCircle size={15} />], ['reviews', 'Reviews', <Star size={15} />]] as const).map(([key, label, icon]) => <button key={key} onClick={() => { setTab(key); setSearch(''); }} className={`relative flex items-center gap-2 py-3 text-xs font-black uppercase tracking-wider transition ${tab === key ? 'text-drivex-accent' : 'text-drivex-text-muted hover:text-drivex-text'}`}>{icon}{label}{key === 'support' && openTickets > 0 && <span className="rounded-full bg-drivex-accent/10 px-1.5 py-0.5 text-[8px] text-drivex-accent">{openTickets}</span>}{key === 'reviews' && pendingReviews > 0 && <span className="rounded-full bg-amber-400/10 px-1.5 py-0.5 text-[8px] text-amber-300">{pendingReviews}</span>}{tab === key && <motion.span layoutId="care-tab" className="absolute inset-x-0 -bottom-px h-0.5 bg-drivex-accent" />}</button>)}</div><div className="relative mb-2 w-full sm:w-64"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-drivex-text-muted" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={tab === 'support' ? 'Find a customer or ticket' : 'Find a review'} className="w-full rounded-lg border border-drivex-border bg-drivex-card py-2 pl-9 pr-3 text-[10px] text-drivex-text outline-none focus:border-drivex-accent" /></div></div>

      {error && <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-300"><span>{error}</span><button onClick={load} className="font-bold underline">Retry</button></div>}{actionError && <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-300"><AlertCircle size={14} />{actionError}<button onClick={() => setActionError('')} className="ml-auto"><X size={13} /></button></div>}

      {tab === 'support' ? <div className="grid min-h-[600px] overflow-hidden rounded-2xl border border-drivex-border bg-drivex-card lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="border-b border-drivex-border lg:border-b-0 lg:border-r"><div className="flex gap-1 overflow-x-auto border-b border-drivex-border p-3">{[['all', 'All'], ['open', 'Open'], ['in_progress', 'Working'], ['waiting_customer', 'Waiting'], ['resolved', 'Resolved']].map(([value, label]) => <button key={value} onClick={() => setTicketFilter(value)} className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[8px] font-bold uppercase tracking-wider ${ticketFilter === value ? 'bg-drivex-accent text-drivex-text-inverse' : 'bg-drivex-sidebar text-drivex-text-muted'}`}>{label}</button>)}</div><div className="max-h-[620px] overflow-y-auto">{loading ? <div className="py-12 text-center text-xs text-drivex-text-muted">Loading requests…</div> : filteredTickets.map((ticket) => <button key={ticket.id} onClick={() => { setActiveTicketId(ticket.id); setActionError(''); }} className={`w-full border-b border-drivex-border/70 p-4 text-left transition ${activeTicketId === ticket.id ? 'bg-drivex-accent/[0.07]' : 'hover:bg-drivex-sidebar/30'}`}><div className="flex items-start justify-between gap-2"><p className="line-clamp-1 text-xs font-bold text-drivex-text">{ticket.subject}</p><span className={`shrink-0 rounded-full px-2 py-0.5 text-[8px] font-bold uppercase ${ticket.priority === 'high' ? 'bg-rose-400/10 text-rose-300' : 'bg-drivex-sidebar text-drivex-text-muted'}`}>{ticket.priority}</span></div><p className="mt-1 text-[10px] text-drivex-text-muted">{ticket.customer_name} · {ticket.category}</p><div className="mt-2 flex items-center justify-between"><span className="text-[8px] text-drivex-text-muted">{ticket.booking_reference || 'General request'}</span><StatusChip status={ticket.status} /></div></button>)}{!loading && filteredTickets.length === 0 && <div className="px-5 py-12 text-center text-xs text-drivex-text-muted">No support requests found.</div>}</div></aside>
        <section className="flex min-h-[500px] flex-col">{activeTicket ? <><div className="flex flex-wrap items-start justify-between gap-3 border-b border-drivex-border p-4 sm:p-5"><div><h2 className="font-black text-drivex-text">{activeTicket.subject}</h2><p className="mt-1 text-[10px] text-drivex-text-muted">{activeTicket.customer_name} · {activeTicket.customer_email}</p><p className="mt-1 text-[9px] text-drivex-accent">{activeTicket.booking_reference ? `${activeTicket.booking_reference} · ${activeTicket.brand || ''} ${activeTicket.model || ''}` : `${activeTicket.category} request`}</p></div><div className="flex flex-wrap gap-2"><select aria-label="Ticket priority" value={activeTicket.priority} onChange={(e) => updateTicket(activeTicket, { priority: e.target.value })} className="rounded-lg border border-drivex-border bg-drivex-sidebar px-2 py-1.5 text-[9px] text-drivex-text [color-scheme:dark]"><option value="low">Low priority</option><option value="normal">Normal</option><option value="high">High priority</option></select><select aria-label="Ticket status" value={activeTicket.status} onChange={(e) => updateTicket(activeTicket, { status: e.target.value })} className="rounded-lg border border-drivex-border bg-drivex-sidebar px-2 py-1.5 text-[9px] text-drivex-text [color-scheme:dark]"><option value="open">Open</option><option value="in_progress">In progress</option><option value="waiting_customer">Waiting customer</option><option value="resolved">Resolved</option></select></div></div><div className="flex-1 space-y-4 overflow-y-auto bg-drivex-sidebar/15 p-4 sm:p-5">{activeTicket.messages.map((message) => <div key={message.id} className={`flex ${message.is_admin ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[88%] rounded-2xl border px-4 py-3 ${message.is_admin ? 'border-drivex-accent/20 bg-drivex-accent/[0.08]' : 'border-drivex-border bg-drivex-card'}`}><div className="mb-1 flex items-center justify-between gap-5"><span className={`text-[9px] font-bold uppercase tracking-wider ${message.is_admin ? 'text-drivex-accent' : 'text-drivex-text-muted'}`}>{message.is_admin ? 'DriveX support' : message.sender_name}</span><time className="text-[8px] text-drivex-text-muted">{dateLabel(message.created_at)}</time></div><p className="whitespace-pre-wrap text-xs leading-relaxed text-drivex-text">{message.message}</p></div></div>)}{activeTicket.messages.length === 0 && <p className="py-10 text-center text-xs text-drivex-text-muted">No messages in this request.</p>}</div><form onSubmit={sendReply} className="border-t border-drivex-border p-4"><div className="flex items-end gap-2"><textarea value={reply} onChange={(e) => setReply(e.target.value)} maxLength={5000} rows={2} placeholder="Write a reply to the customer…" className="min-h-12 flex-1 resize-y rounded-xl border border-drivex-border bg-drivex-sidebar/30 px-3 py-2.5 text-xs text-drivex-text outline-none focus:border-drivex-accent" /><button disabled={sending || !reply.trim()} className="flex h-10 items-center gap-2 rounded-lg bg-drivex-accent px-4 text-[9px] font-black uppercase tracking-wider text-drivex-text-inverse disabled:opacity-50">{sending ? <RefreshCw size={13} className="animate-spin" /> : <Send size={13} />}Reply</button></div><p className="mt-2 text-[8px] text-drivex-text-muted">Sending a reply marks the ticket as waiting for the customer.</p></form></> : <div className="flex flex-1 flex-col items-center justify-center p-8 text-center"><MessageSquareText size={32} className="mb-3 text-drivex-text-muted" /><p className="font-bold text-drivex-text">Select a support request</p><p className="mt-1 text-xs text-drivex-text-muted">Customer conversations appear here.</p></div>}</section>
      </div> : <section className="space-y-4"><div className="flex flex-wrap gap-2">{([['all', 'All reviews'], ['pending', 'Needs review'], ['approved', 'Published'], ['rejected', 'Rejected']] as const).map(([value, label]) => <button key={value} onClick={() => setReviewFilter(value)} className={`rounded-full border px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider transition ${reviewFilter === value ? 'border-drivex-accent/30 bg-drivex-accent/10 text-drivex-accent' : 'border-drivex-border bg-drivex-card text-drivex-text-muted hover:text-drivex-text'}`}>{label}</button>)}</div>{loading ? <div className="py-16 text-center text-xs text-drivex-text-muted">Loading reviews…</div> : filteredReviews.map((review) => <ReviewCard key={review.id} review={review} draft={drafts[review.id] ?? review.admin_response ?? ''} setDraft={(value) => setDrafts((current) => ({ ...current, [review.id]: value }))} saving={savingReview === review.id} onStatus={(status) => updateReview(review, { status })} onReply={() => updateReview(review, { admin_response: drafts[review.id] ?? review.admin_response ?? '' })} />)}{!loading && filteredReviews.length === 0 && <div className="rounded-2xl border border-drivex-border bg-drivex-card py-14 text-center"><Star size={28} className="mx-auto mb-2 text-drivex-text-muted" /><p className="font-bold text-drivex-text">No reviews match this view</p><p className="mt-1 text-xs text-drivex-text-muted">New customer reviews will show here for moderation.</p></div>}</section>}
    </div>
  );
};

const ReviewCard = ({ review, draft, setDraft, saving, onStatus, onReply }: { review: Review; draft: string; setDraft: (value: string) => void; saving: boolean; onStatus: (status: string) => void; onReply: () => void }) => <article className="rounded-2xl border border-drivex-border bg-drivex-card p-4 sm:p-5"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><div className="flex items-center gap-1 text-amber-300">{Array.from({ length: 5 }, (_, index) => <Star key={index} size={13} fill={index < review.rating ? 'currentColor' : 'none'} className={index < review.rating ? '' : 'text-drivex-border'} />)}<span className="ml-1 text-[10px] font-bold text-drivex-text">{review.rating}/5</span></div><h3 className="mt-2 font-black text-drivex-text">{review.brand} {review.model}</h3><p className="mt-0.5 text-[10px] text-drivex-text-muted">{review.customer_name} · {review.booking_reference} · {dateLabel(review.created_at)}</p></div><div className="flex items-center gap-2"><StatusChip status={review.status} /><span className="rounded-lg border border-drivex-border px-2 py-1 text-[9px] text-drivex-text-muted">Review #{review.id}</span></div></div><p className="mt-4 whitespace-pre-wrap rounded-xl bg-drivex-sidebar/30 p-3 text-xs leading-relaxed text-drivex-text">{review.comment || 'No written comment provided.'}</p>{review.admin_response && <div className="mt-3 rounded-xl border border-drivex-accent/15 bg-drivex-accent/[0.04] p-3"><p className="mb-1 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-drivex-accent"><ShieldCheck size={12} /> Your response</p><p className="whitespace-pre-wrap text-xs text-drivex-text">{review.admin_response}</p></div>}<label className="mt-4 block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-widest text-drivex-text-muted">Public response</span><textarea rows={2} maxLength={3000} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a professional response to the customer’s review…" className="w-full resize-y rounded-xl border border-drivex-border bg-drivex-sidebar/30 px-3 py-2.5 text-xs text-drivex-text outline-none focus:border-drivex-accent" /></label><div className="mt-3 flex flex-wrap items-center justify-between gap-2"><div className="flex gap-2"><button disabled={saving} onClick={() => onStatus('approved')} className={`flex items-center gap-1 rounded-lg border px-3 py-2 text-[9px] font-bold uppercase tracking-wider disabled:opacity-50 ${review.status === 'approved' ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' : 'border-drivex-border text-drivex-text-muted hover:text-emerald-300'}`}><ThumbsUp size={12} />Approve</button><button disabled={saving} onClick={() => onStatus('rejected')} className={`flex items-center gap-1 rounded-lg border px-3 py-2 text-[9px] font-bold uppercase tracking-wider disabled:opacity-50 ${review.status === 'rejected' ? 'border-rose-400/30 bg-rose-400/10 text-rose-300' : 'border-drivex-border text-drivex-text-muted hover:text-rose-300'}`}><XCircle size={12} />Reject</button><button disabled={saving} onClick={() => onStatus('pending')} className="rounded-lg border border-drivex-border px-3 py-2 text-[9px] font-bold uppercase tracking-wider text-drivex-text-muted hover:text-drivex-text disabled:opacity-50">Pending</button></div><button disabled={saving || !draft.trim()} onClick={onReply} className="flex items-center gap-1.5 rounded-lg bg-drivex-accent px-3 py-2 text-[9px] font-black uppercase tracking-wider text-drivex-text-inverse disabled:opacity-50">{saving ? <RefreshCw size={12} className="animate-spin" /> : <Reply size={12} />}{review.admin_response ? 'Update response' : 'Post response'}</button></div></article>;

const StatusChip = ({ status }: { status: string }) => { const styles: Record<string, string> = { open: 'bg-sky-400/10 text-sky-300', in_progress: 'bg-violet-400/10 text-violet-300', waiting_customer: 'bg-amber-400/10 text-amber-300', resolved: 'bg-emerald-400/10 text-emerald-300', pending: 'bg-amber-400/10 text-amber-300', approved: 'bg-emerald-400/10 text-emerald-300', rejected: 'bg-rose-400/10 text-rose-300' }; return <span className={`rounded-full px-2 py-1 text-[8px] font-bold uppercase tracking-wider ${styles[status] || 'bg-drivex-sidebar text-drivex-text-muted'}`}>{statusLabels[status] || status}</span>; };
const Metric = ({ label, value, icon, tone }: { label: string; value: number; icon: React.ReactNode; tone: 'cyan' | 'amber' }) => <div className="rounded-2xl border border-drivex-border bg-drivex-card p-4"><div className="flex items-center justify-between"><span className="text-[9px] font-bold uppercase tracking-[0.16em] text-drivex-text-muted">{label}</span><span className={`rounded-lg p-2 ${tone === 'cyan' ? 'bg-drivex-accent/10 text-drivex-accent' : 'bg-amber-400/10 text-amber-300'}`}>{icon}</span></div><p className="mt-2 text-2xl font-black text-drivex-text">{value}</p></div>;
