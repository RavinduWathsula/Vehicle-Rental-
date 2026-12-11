import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, ArrowDownLeft, ArrowUpRight, Banknote, Check, Clock3, Download, FileText, Loader2, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';
import { apiFetch } from '../../services/api';

type BookingPayment = {
  booking_id: number;
  booking_reference: string;
  total_amount: number;
  payment_status: string;
  booking_status: string;
  customer_name: string;
  customer_email: string;
  brand: string;
  model: string;
  registration_number: string;
  paid_amount: number;
  refunded_amount: number;
  balance_due: number;
  ledger_paid: number;
  payment_count: number;
};

type Transaction = {
  id: number;
  booking_id: number;
  booking_reference: string;
  amount: number;
  method: string;
  transaction_reference?: string;
  status: string;
  reason?: string;
  occurred_at: string;
  transaction_type: 'payment' | 'refund';
  customer_name: string;
  customer_email: string;
};

type PaymentData = { bookings: BookingPayment[]; transactions: Transaction[] };
type EntryType = 'payment' | 'refund';
const methods = [
  ['cash', 'Cash'],
  ['bank_transfer', 'Bank transfer'],
  ['credit_card', 'Credit card'],
  ['debit_card', 'Debit card'],
  ['paypal', 'PayPal'],
];
const methodLabel = (value: string) => methods.find(([key]) => key === value)?.[1] || value;
const money = (value: number) => `LKR ${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] || char));

export const AdminPayments = () => {
  const [data, setData] = useState<PaymentData>({ bookings: [], transactions: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'outstanding' | 'refunded'>('all');
  const [selected, setSelected] = useState<BookingPayment | null>(null);
  const [entryType, setEntryType] = useState<EntryType>('payment');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiFetch('/admin/payments');
      if (!response.success) throw new Error('Could not load payment records.');
      setData(response.data || { bookings: [], transactions: [] });
    } catch (err: any) {
      setError(err.message || 'Could not load payment records.');
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const totals = useMemo(() => data.bookings.reduce((acc, booking) => ({
    billed: acc.billed + Number(booking.total_amount || 0),
    paid: acc.paid + Number(booking.paid_amount || 0),
    refunded: acc.refunded + Number(booking.refunded_amount || 0),
    outstanding: acc.outstanding + Number(booking.balance_due || 0),
  }), { billed: 0, paid: 0, refunded: 0, outstanding: 0 }), [data.bookings]);

  const filteredBookings = useMemo(() => data.bookings.filter((booking) => {
    const term = search.toLowerCase();
    const searchable = [booking.booking_reference, booking.customer_name, booking.customer_email, booking.brand, booking.model, booking.registration_number].some((value) => value?.toLowerCase().includes(term));
    const matches = filter === 'all' || (filter === 'outstanding' && booking.balance_due > 0) || (filter === 'refunded' && booking.refunded_amount > 0);
    return searchable && matches;
  }), [data.bookings, filter, search]);

  const openEntry = (booking: BookingPayment, type: EntryType) => {
    setSelected(booking);
    setEntryType(type);
    setAmount(String(type === 'payment' ? booking.balance_due : Math.max(0, booking.paid_amount - booking.refunded_amount)));
    setMethod(type === 'payment' ? 'cash' : 'bank_transfer');
    setReference('');
    setReason('');
    setSaveError('');
  };

  const saveEntry = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    setSaveError('');
    try {
      const isRefund = entryType === 'refund';
      await apiFetch(`/admin/bookings/${selected.booking_id}/${isRefund ? 'refunds' : 'payments'}`, {
        method: 'POST',
        body: JSON.stringify(isRefund
          ? { amount: Number(amount), refund_method: method, transaction_reference: reference, reason }
          : { amount: Number(amount), payment_method: method, transaction_reference: reference }),
      });
      setSelected(null);
      await load();
    } catch (err: any) {
      setSaveError(err.message || `Could not record the ${entryType}.`);
    } finally { setSaving(false); }
  };

  const printReceipt = (transaction: Transaction) => {
    const refund = transaction.transaction_type === 'refund';
    const receiptNo = `${refund ? 'RF' : 'RC'}-${String(transaction.id).padStart(6, '0')}`;
    const date = new Date(transaction.occurred_at).toLocaleString();
    const receiptWindow = window.open('', '_blank', 'width=760,height=820');
    if (!receiptWindow) { setError('Allow pop-ups to print or save a receipt.'); return; }
    receiptWindow.document.write(`<!doctype html><html><head><title>${escapeHtml(receiptNo)} · DRIVEX</title><style>body{font-family:Arial,sans-serif;color:#17212b;margin:0;padding:48px}.sheet{max-width:640px;margin:auto;border:1px solid #dce3e9;border-radius:16px;padding:38px}.brand{font-size:14px;letter-spacing:5px;font-weight:900;color:#008ec2}.type{margin:36px 0 6px;font-size:28px;font-weight:800}.muted{color:#66727f;font-size:13px}.row{display:flex;justify-content:space-between;gap:20px;border-bottom:1px solid #e8edf1;padding:13px 0;font-size:14px}.amount{font-weight:800;font-size:24px;color:${refund ? '#b42318' : '#087443'}}.foot{margin-top:32px;border-top:1px solid #e8edf1;padding-top:20px;font-size:11px;color:#66727f}@media print{body{padding:0}.sheet{border:0}}</style></head><body><main class="sheet"><div class="brand">DRIVEX</div><div class="type">${refund ? 'Refund receipt' : 'Payment receipt'}</div><div class="muted">${escapeHtml(receiptNo)} · ${escapeHtml(date)}</div><div style="height:24px"></div><div class="row"><span>Customer</span><strong>${escapeHtml(transaction.customer_name)}</strong></div><div class="row"><span>Email</span><span>${escapeHtml(transaction.customer_email)}</span></div><div class="row"><span>Booking</span><strong>${escapeHtml(transaction.booking_reference)}</strong></div><div class="row"><span>${refund ? 'Refund method' : 'Payment method'}</span><span>${escapeHtml(methodLabel(transaction.method))}</span></div>${transaction.transaction_reference ? `<div class="row"><span>Transaction reference</span><span>${escapeHtml(transaction.transaction_reference)}</span></div>` : ''}${refund && transaction.reason ? `<div class="row"><span>Reason</span><span>${escapeHtml(transaction.reason)}</span></div>` : ''}<div class="row"><span>${refund ? 'Refund amount' : 'Amount received'}</span><strong class="amount">${escapeHtml(money(transaction.amount))}</strong></div><div class="foot">${refund ? 'Refund recorded by DRIVEX administration.' : 'Payment recorded by DRIVEX administration.'} This receipt is a record of the transaction entered in the rental system.</div><script>window.onload=()=>window.print()</script></main></body></html>`);
    receiptWindow.document.close();
  };

  const printBookingSummary = (booking: BookingPayment) => {
    const receiptWindow = window.open('', '_blank', 'width=760,height=820');
    if (!receiptWindow) { setError('Allow pop-ups to print or save a statement.'); return; }
    receiptWindow.document.write(`<!doctype html><html><head><title>Statement · ${escapeHtml(booking.booking_reference)} · DRIVEX</title><style>body{font-family:Arial,sans-serif;color:#17212b;margin:0;padding:48px}.sheet{max-width:640px;margin:auto;border:1px solid #dce3e9;border-radius:16px;padding:38px}.brand{font-size:14px;letter-spacing:5px;font-weight:900;color:#008ec2}.type{margin:36px 0 6px;font-size:28px;font-weight:800}.muted{color:#66727f;font-size:13px}.row{display:flex;justify-content:space-between;gap:20px;border-bottom:1px solid #e8edf1;padding:13px 0;font-size:14px}.foot{margin-top:32px;border-top:1px solid #e8edf1;padding-top:20px;font-size:11px;color:#66727f}@media print{body{padding:0}.sheet{border:0}}</style></head><body><main class="sheet"><div class="brand">DRIVEX</div><div class="type">Booking balance statement</div><div class="muted">${escapeHtml(booking.booking_reference)} · Issued ${escapeHtml(new Date().toLocaleString())}</div><div style="height:24px"></div><div class="row"><span>Customer</span><strong>${escapeHtml(booking.customer_name)}</strong></div><div class="row"><span>Vehicle</span><span>${escapeHtml(`${booking.brand} ${booking.model} · ${booking.registration_number}`)}</span></div><div class="row"><span>Booking total</span><strong>${escapeHtml(money(booking.total_amount))}</strong></div><div class="row"><span>Payments recorded</span><strong>${escapeHtml(money(booking.paid_amount))}</strong></div><div class="row"><span>Refunds recorded</span><strong>${escapeHtml(money(booking.refunded_amount))}</strong></div><div class="row"><span>Outstanding balance</span><strong>${escapeHtml(money(booking.balance_due))}</strong></div><div class="foot">This is a booking balance statement generated from records in the DRIVEX rental system. Individual payment receipts are available in the transaction history when transaction records exist.</div><script>window.onload=()=>window.print()</script></main></body></html>`);
    receiptWindow.document.close();
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-drivex-accent"><Banknote size={14} /> Finance / Reconciliation</div><h1 className="text-2xl font-black italic uppercase tracking-wider text-drivex-text sm:text-3xl">Payments & Refunds</h1><p className="mt-1 text-xs text-drivex-text-muted sm:text-sm">Reconcile booking balances, log payments and refunds, and print transaction receipts.</p></div><button onClick={load} className="flex w-fit items-center gap-2 rounded-lg border border-drivex-border bg-drivex-card px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-drivex-text transition hover:border-drivex-accent"><RefreshCw size={14} className={loading ? 'animate-spin text-drivex-accent' : ''} /> Refresh ledger</button></div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4"><MoneyCard title="Total billed" value={totals.billed} note="Booking totals" tone="cyan" icon={<FileText size={17} />} /><MoneyCard title="Payments recorded" value={totals.paid} note="Gross amount received" tone="emerald" icon={<ArrowDownLeft size={17} />} /><MoneyCard title="Refunds recorded" value={totals.refunded} note="Refunds logged as sent" tone="rose" icon={<ArrowUpRight size={17} />} /><MoneyCard title="Outstanding" value={totals.outstanding} note="Balance due after refunds" tone="amber" icon={<Clock3 size={17} />} /></div>

      {error && <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-300"><span>{error}</span><button onClick={load} className="font-bold underline">Retry</button></div>}

      <section className="overflow-hidden rounded-2xl border border-drivex-border bg-drivex-card shadow-sm">
        <div className="flex flex-col gap-3 border-b border-drivex-border bg-drivex-sidebar/40 p-4 lg:flex-row lg:items-center lg:justify-between"><div className="relative w-full lg:max-w-sm"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-drivex-text-muted" size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search booking, customer, vehicle" className="w-full rounded-lg border border-drivex-border bg-drivex-card py-2.5 pl-9 pr-3 text-xs text-drivex-text outline-none focus:border-drivex-accent" /></div><div className="flex gap-1 rounded-lg border border-drivex-border bg-drivex-card p-1">{([['all', 'All bookings'], ['outstanding', 'Outstanding'], ['refunded', 'Refunds']] as const).map(([value, label]) => <button key={value} onClick={() => setFilter(value)} className={`rounded-md px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider transition ${filter === value ? 'bg-drivex-accent text-drivex-text-inverse' : 'text-drivex-text-muted hover:text-drivex-text'}`}>{label}</button>)}</div></div>
        {loading ? <div className="flex items-center justify-center gap-2 py-16 text-sm text-drivex-text-muted"><Loader2 size={16} className="animate-spin" /> Loading finance ledger…</div> : <div className="overflow-x-auto"><table className="w-full min-w-[920px] text-left"><thead><tr className="border-b border-drivex-border bg-drivex-sidebar/20">{['Booking / Customer', 'Vehicle', 'Total', 'Paid', 'Refunded', 'Balance', 'Status', 'Actions'].map((head) => <th key={head} className="px-4 py-3 text-[9px] font-bold uppercase tracking-wider text-drivex-text-muted">{head}</th>)}</tr></thead><tbody>{filteredBookings.map((booking) => <tr key={booking.booking_id} className="border-b border-drivex-border/70 transition hover:bg-drivex-sidebar/20"><td className="px-4 py-3.5"><p className="font-mono text-[10px] font-bold text-drivex-accent">{booking.booking_reference}</p><p className="mt-1 text-xs font-bold text-drivex-text">{booking.customer_name}</p><p className="text-[9px] text-drivex-text-muted">{booking.customer_email}</p></td><td className="px-4 py-3.5"><p className="text-xs font-bold text-drivex-text">{booking.brand} {booking.model}</p><p className="text-[9px] text-drivex-text-muted">{booking.registration_number}</p></td><td className="px-4 py-3.5 text-xs font-bold text-drivex-text">{money(booking.total_amount)}</td><td className="px-4 py-3.5"><p className="text-xs font-bold text-emerald-300">{money(booking.paid_amount)}</p>{booking.payment_count === 0 && booking.paid_amount > 0 && <p className="mt-0.5 text-[8px] text-drivex-text-muted">Booking status record</p>}</td><td className="px-4 py-3.5 text-xs font-bold text-rose-300">{money(booking.refunded_amount)}</td><td className={`px-4 py-3.5 text-xs font-black ${booking.balance_due > 0 ? 'text-amber-300' : 'text-drivex-text-muted'}`}>{money(booking.balance_due)}</td><td className="px-4 py-3.5"><StatusBadge status={booking.payment_status} /></td><td className="px-4 py-3.5"><div className="flex items-center gap-1.5">{booking.balance_due > 0 && <button onClick={() => openEntry(booking, 'payment')} className="rounded-md border border-emerald-400/20 bg-emerald-400/[0.06] px-2 py-1.5 text-[8px] font-bold uppercase tracking-wider text-emerald-300 hover:border-emerald-400/50">Record payment</button>}{booking.paid_amount > booking.refunded_amount && <button onClick={() => openEntry(booking, 'refund')} className="rounded-md border border-rose-400/20 bg-rose-400/[0.06] px-2 py-1.5 text-[8px] font-bold uppercase tracking-wider text-rose-300 hover:border-rose-400/50">Refund</button>}<button onClick={() => printBookingSummary(booking)} title="Print booking balance statement" className="rounded-md border border-drivex-border p-1.5 text-drivex-text-muted hover:text-drivex-accent"><Download size={13} /></button></div></td></tr>)}{filteredBookings.length === 0 && <tr><td colSpan={8} className="py-14 text-center text-xs text-drivex-text-muted">No bookings match this filter.</td></tr>}</tbody></table></div>}
      </section>

      <section className="overflow-hidden rounded-2xl border border-drivex-border bg-drivex-card"><div className="flex items-center justify-between border-b border-drivex-border px-5 py-4"><div><h2 className="font-black text-drivex-text">Transaction history</h2><p className="mt-0.5 text-xs text-drivex-text-muted">Payments received and refunds recorded</p></div><span className="rounded-full bg-drivex-sidebar px-2.5 py-1 text-[9px] font-bold text-drivex-text-muted">{data.transactions.length} records</span></div><div className="divide-y divide-drivex-border">{data.transactions.slice(0, 12).map((transaction) => { const refund = transaction.transaction_type === 'refund'; return <div key={`${transaction.transaction_type}-${transaction.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"><div className="flex min-w-0 items-center gap-3"><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${refund ? 'bg-rose-400/10 text-rose-300' : 'bg-emerald-400/10 text-emerald-300'}`}>{refund ? <ArrowUpRight size={16} /> : <ArrowDownLeft size={16} />}</span><div className="min-w-0"><p className="truncate text-xs font-bold text-drivex-text">{refund ? 'Refund recorded' : 'Payment received'} <span className="font-mono font-normal text-drivex-accent">· {transaction.booking_reference}</span></p><p className="mt-0.5 truncate text-[9px] text-drivex-text-muted">{transaction.customer_name} · {methodLabel(transaction.method)} · {new Date(transaction.occurred_at).toLocaleString()}</p></div></div><div className="flex items-center gap-3"><span className={`text-xs font-black ${refund ? 'text-rose-300' : 'text-emerald-300'}`}>{refund ? '−' : '+'}{money(transaction.amount)}</span><button onClick={() => printReceipt(transaction)} className="flex items-center gap-1 rounded-md border border-drivex-border px-2 py-1.5 text-[8px] font-bold uppercase tracking-wider text-drivex-text-muted hover:text-drivex-accent"><Download size={11} /> Receipt</button></div></div>; })}{data.transactions.length === 0 && <div className="py-10 text-center text-xs text-drivex-text-muted">No transaction rows have been recorded yet. Older bookings may still show payment status based on their booking record.</div>}</div>{data.transactions.length > 12 && <div className="border-t border-drivex-border px-5 py-3 text-center text-[9px] text-drivex-text-muted">Showing latest 12 of {data.transactions.length} transactions.</div>}</section>

      <AnimatePresence>{selected && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setSelected(null); }}><motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} className="w-full max-w-lg overflow-hidden rounded-t-2xl border border-drivex-border bg-drivex-card shadow-2xl sm:rounded-2xl"><div className="flex items-start justify-between border-b border-drivex-border bg-drivex-sidebar/50 px-5 py-4"><div><div className={`mb-1 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.2em] ${entryType === 'refund' ? 'text-rose-300' : 'text-emerald-300'}`}>{entryType === 'refund' ? <ArrowUpRight size={12} /> : <ArrowDownLeft size={12} />}{entryType === 'refund' ? 'Refund record' : 'Payment record'}</div><h2 className="text-lg font-black text-drivex-text">{entryType === 'refund' ? 'Record refund sent' : 'Record payment received'}</h2><p className="mt-1 text-xs text-drivex-text-muted">{selected.booking_reference} · {selected.customer_name}</p></div><button onClick={() => setSelected(null)} disabled={saving} className="rounded-lg border border-drivex-border p-2 text-drivex-text-muted hover:text-drivex-text"><X size={16} /></button></div><form onSubmit={saveEntry} className="space-y-4 p-5"><div className="grid grid-cols-2 gap-3 rounded-xl border border-drivex-border bg-drivex-sidebar/30 p-3"><div><p className="text-[8px] font-bold uppercase tracking-widest text-drivex-text-muted">{entryType === 'refund' ? 'Refundable' : 'Outstanding'}</p><p className="mt-1 text-sm font-black text-drivex-text">{money(entryType === 'refund' ? Math.max(0, selected.paid_amount - selected.refunded_amount) : selected.balance_due)}</p></div><div><p className="text-[8px] font-bold uppercase tracking-widest text-drivex-text-muted">Booking total</p><p className="mt-1 text-sm font-black text-drivex-text">{money(selected.total_amount)}</p></div></div><label className="block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-widest text-drivex-text-muted">Amount · LKR *</span><input required type="number" min="0.01" max={entryType === 'refund' ? Math.max(0, selected.paid_amount - selected.refunded_amount) : selected.balance_due} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-lg border border-drivex-border bg-drivex-sidebar/30 px-3 py-2.5 text-sm font-bold text-drivex-text outline-none focus:border-drivex-accent" /></label><label className="block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-widest text-drivex-text-muted">{entryType === 'refund' ? 'Refund method' : 'Payment method'}</span><select value={method} onChange={(e) => setMethod(e.target.value)} className="w-full rounded-lg border border-drivex-border bg-drivex-sidebar/30 px-3 py-2.5 text-xs text-drivex-text outline-none focus:border-drivex-accent [color-scheme:dark]">{methods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-widest text-drivex-text-muted">Transaction reference</span><input maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Bank / processor reference (optional)" className="w-full rounded-lg border border-drivex-border bg-drivex-sidebar/30 px-3 py-2.5 text-xs text-drivex-text outline-none focus:border-drivex-accent" /></label>{entryType === 'refund' && <label className="block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-widest text-drivex-text-muted">Reason for refund *</span><textarea required maxLength={500} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Cancellation, adjustment, or other reason" className="w-full resize-y rounded-lg border border-drivex-border bg-drivex-sidebar/30 px-3 py-2.5 text-xs text-drivex-text outline-none focus:border-drivex-accent" /></label>}<div className="flex items-start gap-2 rounded-lg border border-amber-400/15 bg-amber-400/[0.04] p-3 text-[9px] leading-relaxed text-amber-200"><ShieldCheck size={13} className="mt-0.5 shrink-0" />{entryType === 'refund' ? 'This records a refund already sent to the customer. It does not initiate a transfer through a payment provider.' : 'This logs money already received. It does not charge a card or contact a payment provider.'}</div>{saveError && <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-300"><AlertCircle size={14} />{saveError}</div>}<div className="flex justify-end gap-2 border-t border-drivex-border pt-4"><button type="button" onClick={() => setSelected(null)} disabled={saving} className="rounded-lg border border-drivex-border px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-drivex-text-muted">Cancel</button><button type="submit" disabled={saving || Number(amount) <= 0} className={`flex items-center gap-2 rounded-lg px-4 py-2.5 text-[10px] font-black uppercase tracking-wider text-white disabled:opacity-60 ${entryType === 'refund' ? 'bg-rose-600 hover:bg-rose-500' : 'bg-emerald-600 hover:bg-emerald-500'}`}>{saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}{saving ? 'Saving' : `Save ${entryType}`}</button></div></form></motion.div></div>}</AnimatePresence>
    </div>
  );
};

const StatusBadge = ({ status }: { status: string }) => {
  const normalized = (status || 'pending').toLowerCase();
  const colors: Record<string, string> = { paid: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300', partial: 'border-amber-400/20 bg-amber-400/10 text-amber-300', refunded: 'border-rose-400/20 bg-rose-400/10 text-rose-300', pending: 'border-drivex-border bg-drivex-sidebar text-drivex-text-muted' };
  return <span className={`rounded-full border px-2 py-1 text-[8px] font-bold uppercase tracking-wider ${colors[normalized] || colors.pending}`}>{normalized}</span>;
};

const MoneyCard = ({ title, value, note, icon, tone }: { title: string; value: number; note: string; icon: React.ReactNode; tone: 'cyan' | 'emerald' | 'rose' | 'amber' }) => {
  const styles = { cyan: 'text-drivex-accent bg-drivex-accent/10', emerald: 'text-emerald-300 bg-emerald-400/10', rose: 'text-rose-300 bg-rose-400/10', amber: 'text-amber-300 bg-amber-400/10' };
  return <div className="rounded-2xl border border-drivex-border bg-drivex-card p-4 sm:p-5"><div className="flex items-start justify-between"><span className="text-[9px] font-bold uppercase tracking-[0.16em] text-drivex-text-muted">{title}</span><span className={`rounded-lg p-2 ${styles[tone]}`}>{icon}</span></div><p className="mt-2 truncate text-xl font-black text-drivex-text sm:text-2xl">{money(value)}</p><p className="mt-1 text-[9px] text-drivex-text-muted">{note}</p></div>;
};
