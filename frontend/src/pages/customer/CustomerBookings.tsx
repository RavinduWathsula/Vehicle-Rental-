import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Calendar, 
  MapPin, 
  Clock, 
  Car, 
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  Eye,
  Star,
  Send,
  X
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { getCustomerBookings, type CustomerBooking } from '../../lib/api';
import { BookingDetailsModal } from '../../components/ui/BookingDetailsModal';
import { apiFetch } from '../../services/api';

type CustomerReview = { id: number; booking_id: number; rating: number; comment: string; status: string; admin_response?: string | null; brand?: string; model?: string };

export const CustomerBookings = () => {
  const [bookings, setBookings] = useState<CustomerBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedBookingForDetails, setSelectedBookingForDetails] = useState<CustomerBooking | null>(null);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [reviewBooking, setReviewBooking] = useState<CustomerBooking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const loadBookings = async () => {
    try {
      setLoading(true);
      const data = await getCustomerBookings();
      setBookings(data || []);
      const reviewData = await apiFetch('/reviews/mine');
      setReviews(reviewData.data || []);
    } catch (err) {
      console.error('Error fetching customer bookings:', err);
    } finally {
      setLoading(false);
    }
  };

  const submitReview = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reviewBooking) return;
    setReviewSaving(true);
    setReviewError('');
    try {
      await apiFetch('/reviews', {
        method: 'POST',
        body: JSON.stringify({ booking_id: reviewBooking.internalId, rating: reviewRating, comment: reviewComment }),
      });
      const reviewData = await apiFetch('/reviews/mine');
      setReviews(reviewData.data || []);
      setReviewBooking(null);
      setReviewComment('');
      setReviewRating(5);
    } catch (err: any) {
      setReviewError(err.message || 'Could not submit your review.');
    } finally { setReviewSaving(false); }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const filteredBookings = bookings.filter(b => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = 
      b.id.toLowerCase().includes(term) ||
      b.vehicle.name.toLowerCase().includes(term) ||
      b.vehicle.brand.toLowerCase().includes(term);

    const matchesStatus = statusFilter === 'all' || b.status.toLowerCase() === statusFilter.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 pb-20">
      {/* Animated Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <motion.div 
          animate={{ x: ['-20%', '20%', '-20%'], y: ['20%', '-20%', '20%'] }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className="absolute top-0 right-0 w-[80vw] h-[80vw] bg-[radial-gradient(ellipse_at_center,_var(--color-drivex-accent)_0%,_transparent_50%)] opacity-[0.03] blur-[100px] rounded-full"
        />
      </div>

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-[var(--text)] italic uppercase tracking-wider mb-2">My Bookings</h1>
          <p className="text-[var(--text-muted)] text-sm">View and manage all your past, present, and future rentals.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={loadBookings}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--card)] border border-[var(--border)] hover:border-[var(--accent)] text-[var(--text)] rounded-sm text-xs font-bold uppercase tracking-wider transition-all"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-[var(--accent)]' : ''} />
            Refresh
          </button>
          <Link 
            to="/dashboard/vehicles"
            className="px-6 py-2.5 bg-[var(--accent)] text-[var(--text-inverse)] font-bold uppercase tracking-widest text-xs hover:bg-[var(--accent-hover)] transition-all rounded-sm flex items-center gap-2 w-fit shadow-md shadow-[var(--accent)]/20"
          >
            <Car size={16} />
            Book New Vehicle
          </Link>
        </div>
      </div>

      <div className="relative z-10 bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden backdrop-blur-md shadow-sm">
        <div className="p-4 border-b border-[var(--border)] flex flex-col md:flex-row gap-4 justify-between items-center bg-[var(--sidebar)]">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={18} />
            <input 
              type="text"
              placeholder="Search by booking ID or vehicle..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[var(--card)] border border-[var(--border)] rounded-lg pl-10 pr-4 py-2 text-sm text-[var(--text)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all shadow-sm"
            />
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <select 
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-[var(--card)] border border-[var(--border)] rounded-lg px-4 py-2 text-sm font-bold text-[var(--text)] focus:outline-none focus:border-[var(--accent)] transition-all w-full md:w-auto shadow-sm"
            >
              <option value="all">All Statuses</option>
              <option value="upcoming">Upcoming</option>
              <option value="confirmed">Confirmed</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="p-6">
          {filteredBookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-24 h-24 bg-[var(--sidebar)] rounded-full flex items-center justify-center mb-6 border border-[var(--border)] shadow-sm">
                <Car className="text-[var(--text-muted)]" size={40} />
              </div>
              <h3 className="text-2xl font-bold text-[var(--text)] uppercase tracking-wider mb-2">No Bookings Yet</h3>
              <p className="text-[var(--text-muted)] max-w-md mb-8">
                {searchTerm || statusFilter !== 'all' 
                  ? 'No reservations matched your filter criteria.'
                  : "You haven't made any reservations yet. Browse our exclusive fleet and book your next premium vehicle."}
              </p>
              <Link 
                to="/dashboard/vehicles"
                className="px-8 py-3 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold uppercase tracking-widest text-sm rounded-lg transition-all shadow-md"
              >
                Browse Fleet
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredBookings.map((booking, index) => {
                const isCompleted = booking.status === 'completed';
                const isActive = booking.status === 'active';
                const isConfirmed = (booking.status as string) === 'confirmed' || booking.status === 'upcoming';
                const isCancelled = booking.status === 'cancelled';

                return (
                  <motion.div
                    key={booking.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="bg-[var(--sidebar)] border border-[var(--border)] rounded-xl p-4 flex flex-col md:flex-row gap-6 items-center hover:bg-[var(--card-hover)] transition-colors group shadow-sm"
                  >
                    <div className="w-full md:w-48 h-32 rounded-lg overflow-hidden shrink-0 relative border border-[var(--border)]">
                      <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] to-transparent opacity-60 z-10" />
                      <img 
                        src={booking.vehicle.imageUrl} 
                        alt={booking.vehicle.name} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                      />
                      <div className="absolute bottom-2 left-2 z-20">
                        <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-widest">{booking.id}</span>
                      </div>
                    </div>

                    <div className="flex-1 flex flex-col md:flex-row md:items-center justify-between w-full gap-6">
                      <div className="space-y-3">
                        <h3 className="text-xl font-bold text-[var(--text)] uppercase tracking-wider">{booking.vehicle.name}</h3>
                        <div className="flex flex-wrap items-center gap-4 text-sm text-[var(--text-muted)]">
                          <div className="flex items-center gap-1.5">
                            <Calendar size={14} className="text-[var(--accent)]" />
                            <span>{booking.pickupDate} to {booking.returnDate}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <MapPin size={14} className="text-[var(--accent)]" />
                            <span>{booking.pickupLocation}</span>
                          </div>
                        </div>

                        {booking.driver && (
                          <div className="flex items-center gap-3 bg-[var(--card)] px-3.5 py-2 rounded-xl border border-[var(--border)] w-fit">
                            <div className="w-8 h-8 rounded-full overflow-hidden border border-[var(--accent)] shrink-0 bg-[var(--sidebar)] flex items-center justify-center shadow-sm">
                              {booking.driver.profileImage ? (
                                <img 
                                  src={booking.driver.profileImage} 
                                  alt={booking.driver.name} 
                                  className="w-full h-full object-cover" 
                                />
                              ) : (
                                <span className="text-xs font-bold text-[var(--accent)]">
                                  {booking.driver.name.charAt(0)}
                                </span>
                              )}
                            </div>
                            <div className="text-xs">
                              <span className="text-[var(--text-muted)] block text-[10px] uppercase tracking-wider font-semibold">Chauffeur</span>
                              <span className="font-bold text-[var(--text)]">{booking.driver.name}</span>
                              {booking.driver.phone && (
                                <span className="text-[var(--text-muted)] ml-2 font-mono">({booking.driver.phone})</span>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-widest border ${
                            isCompleted ? 'bg-green-500/10 text-green-500 border-green-500/20' :
                            isActive ? 'bg-[var(--accent)]/10 text-[var(--accent)] border-[var(--accent)]/20' :
                            isConfirmed ? 'bg-purple-500/10 text-purple-500 border-purple-500/20' :
                            isCancelled ? 'bg-red-500/10 text-red-500 border-red-500/20' :
                            'bg-orange-500/10 text-orange-400 border-orange-500/20'
                          }`}>
                            {isCompleted && <CheckCircle2 size={12} />}
                            {isActive && <Clock size={12} />}
                            {isConfirmed && <CheckCircle2 size={12} />}
                            {isCancelled && <XCircle size={12} />}
                            {!isCompleted && !isActive && !isConfirmed && !isCancelled && <Clock size={12} />}
                            {booking.status}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-4 md:border-l md:border-[var(--border)] md:pl-6 w-full md:w-auto">
                        <div className="text-left md:text-right">
                          <p className="text-xs text-[var(--text-muted)] uppercase tracking-widest mb-1">Total Amount</p>
                          <p className="text-2xl font-black text-[var(--text)]">
                            LKR {booking.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {isCompleted && (() => {
                            const submittedReview = reviews.find((review) => review.booking_id === booking.internalId);
                            return submittedReview ? (
                              <span className="flex items-center gap-1 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5 text-[10px] font-bold text-emerald-500"><Star size={12} fill="currentColor" /> Review {submittedReview.status}</span>
                            ) : (
                              <button onClick={() => { setReviewBooking(booking); setReviewError(''); }} className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-1.5 text-xs font-bold text-amber-600 transition hover:bg-amber-500/10"><Star size={13} /> Leave a review</button>
                            );
                          })()}
                          <button
                            onClick={() => setSelectedBookingForDetails(booking)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[var(--accent)]/10 hover:bg-[var(--accent)] text-[var(--accent)] hover:text-[var(--text-inverse)] transition-all cursor-pointer shadow-sm"
                          >
                            <Eye size={13} /> View Details
                          </button>
                        </div>
                      </div>
                      {isCompleted && reviews.find((review) => review.booking_id === booking.internalId)?.admin_response && <div className="basis-full rounded-lg border border-[var(--accent)]/20 bg-[var(--accent)]/5 p-3 text-xs"><p className="mb-1 text-[9px] font-bold uppercase tracking-widest text-[var(--accent)]">DriveX response</p><p className="text-[var(--text)]">{reviews.find((review) => review.booking_id === booking.internalId)?.admin_response}</p></div>}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Booking Details Modal */}
      <BookingDetailsModal
        isOpen={!!selectedBookingForDetails}
        onClose={() => setSelectedBookingForDetails(null)}
        booking={selectedBookingForDetails}
      />

      {reviewBooking && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="w-full max-w-lg rounded-t-2xl border border-[var(--border)] bg-[var(--card)] p-5 shadow-2xl sm:rounded-2xl sm:p-6">
            <div className="mb-5 flex items-start justify-between"><div><p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[var(--accent)]">Completed rental</p><h2 className="mt-1 text-xl font-black text-[var(--text)]">Review your {reviewBooking.vehicle.name}</h2><p className="mt-1 text-xs text-[var(--text-muted)]">Booking {reviewBooking.id}</p></div><button type="button" onClick={() => setReviewBooking(null)} className="rounded-lg border border-[var(--border)] p-2 text-[var(--text-muted)]"><X size={16} /></button></div>
            <form onSubmit={submitReview} className="space-y-4">
              <fieldset><legend className="mb-2 text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">Your rating</legend><div className="flex gap-1">{[1, 2, 3, 4, 5].map((rating) => <button type="button" key={rating} onClick={() => setReviewRating(rating)} aria-label={`${rating} star${rating === 1 ? '' : 's'}`} className={`rounded-md p-1 transition ${rating <= reviewRating ? 'text-amber-400' : 'text-[var(--border)]'}`}><Star size={28} fill={rating <= reviewRating ? 'currentColor' : 'none'} /></button>)}</div></fieldset>
              <label className="block"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">Your review <span className="font-normal normal-case tracking-normal">(optional)</span></span><textarea rows={4} maxLength={3000} value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} placeholder="Tell other renters about your experience…" className="w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]" /></label>
              {reviewError && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 p-3 text-xs text-rose-500">{reviewError}</p>}
              <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4"><p className="text-[9px] text-[var(--text-muted)]">Your review will appear after moderation.</p><button disabled={reviewSaving} className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-[10px] font-black uppercase tracking-wider text-[var(--text-inverse)] disabled:opacity-50">{reviewSaving ? <RefreshCw size={13} className="animate-spin" /> : <Send size={13} />}Submit review</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
