import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { type BookingPayload, type Vehicle, calculateBookingPrice, createBooking, type BookingCalculationResponse } from '../../../lib/api';
import { Button } from '../../ui/Button';
import { ShieldAlert, AlertCircle, ShieldCheck } from 'lucide-react';

interface Props {
  data: BookingPayload;
  vehicle: Vehicle;
  prev: () => void;
}

export const StepConfirm: React.FC<Props> = ({ data, vehicle, prev }) => {
  const navigate = useNavigate();
  const [pricing, setPricing] = useState<BookingCalculationResponse | null>(null);
  const [loadingPrice, setLoadingPrice] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchPricing = async () => {
      setLoadingPrice(true);
      setError('');
      try {
        const result = await calculateBookingPrice({
          vehicleId: vehicle.id,
          pickupDate: data.pickupDate,
          returnDate: data.returnDate,
          extras: data.extras || [],
          driverId: data.driverId ? String(data.driverId) : null
        });
        setPricing(result);
      } catch (err) {
        setError('Failed to securely calculate pricing. Please try again.');
      } finally {
        setLoadingPrice(false);
      }
    };

    fetchPricing();
  }, [vehicle.id, data.pickupDate, data.returnDate, data.extras, data.driverId]);

  const handleConfirm = async () => {
    setSubmitting(true);
    setError('');

    const token = localStorage.getItem('drivex_token');
    if (!token) {
      setError('Please log in or register an account to complete your booking.');
      setSubmitting(false);
      setTimeout(() => {
        navigate('/login');
      }, 1500);
      return;
    }

    try {
      const response = await createBooking(data);
      if (response.status === 'confirmed' || response.reference) {
        window.dispatchEvent(new Event('notifications-updated'));
        navigate('/dashboard/bookings', { state: { confirmedBooking: response } });
      } else {
        throw new Error(response.message || 'Booking could not be confirmed.');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while confirming your booking.');
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <h2 className="text-xl sm:text-2xl font-heading font-bold text-[var(--text)] mb-2">Final Review</h2>
      <p className="text-[var(--text-muted)] mb-6 sm:mb-8 text-xs sm:text-sm">Please review your journey details, assigned chauffeur, and final costs.</p>

      {loadingPrice ? (
        <div className="flex-1 flex items-center justify-center flex-col gap-4 py-12">
          <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
          <p className="text-[var(--text-muted)] text-xs sm:text-sm">Securely calculating pricing with backend...</p>
        </div>
      ) : pricing ? (
        <div className="flex-1 flex flex-col md:flex-row gap-6 sm:gap-8">
          {/* Summary Left */}
          <div className="flex-1 flex flex-col gap-5 sm:gap-6 bg-[var(--sidebar)] p-4 sm:p-6 rounded-xl border border-[var(--border)]">
            <div>
              <h3 className="text-[var(--accent)] text-xs font-bold tracking-widest uppercase mb-3 sm:mb-4">Journey</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 text-xs sm:text-sm">
                <div>
                  <span className="block text-[var(--text-muted)] mb-1">Pickup</span>
                  <span className="text-[var(--text)] font-bold">{data.pickupLocation}</span>
                  <span className="block text-[var(--text-muted)] mt-1">{data.pickupDate} at {data.pickupTime}</span>
                </div>
                <div>
                  <span className="block text-[var(--text-muted)] mb-1">Return</span>
                  <span className="text-[var(--text)] font-bold">{data.returnLocation}</span>
                  <span className="block text-[var(--text-muted)] mt-1">{data.returnDate} at {data.returnTime}</span>
                </div>
              </div>
            </div>
            
            <div className="h-px w-full bg-[var(--border)]" />

            <div>
              <h3 className="text-[var(--accent)] text-xs font-bold tracking-widest uppercase mb-3 sm:mb-4">Customer Details</h3>
              <div className="text-xs sm:text-sm">
                <span className="text-[var(--text)] block font-bold">{data.customer.firstName} {data.customer.lastName}</span>
                <span className="text-[var(--text-muted)] block mt-1">{data.customer.email}</span>
                <span className="text-[var(--text-muted)] block mt-1">{data.customer.phone}</span>
                <span className="text-[var(--text-muted)] block mt-2 text-xs font-mono">License: {data.customer.licenseNumber}</span>
              </div>
            </div>

            {/* Assigned Driver / Chauffeur Section */}
            {data.driver && (
              <>
                <div className="h-px w-full bg-[var(--border)]" />
                <div>
                  <h3 className="text-[var(--accent)] text-xs font-bold tracking-widest uppercase mb-3 flex items-center gap-2">
                    <span>Assigned Chauffeur</span>
                    <span className="text-[10px] bg-[var(--accent)]/15 text-[var(--accent)] px-2 py-0.5 rounded-full font-bold">Included</span>
                  </h3>
                  <div className="flex items-center gap-3.5 bg-[var(--card)] p-3 rounded-lg border border-[var(--border)]">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 border-[var(--accent)] overflow-hidden shrink-0 bg-[var(--sidebar)] flex items-center justify-center shadow-md">
                      {data.driver.profile_image ? (
                        <img 
                          src={data.driver.profile_image} 
                          alt={data.driver.name} 
                          className="w-full h-full object-cover" 
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-bold text-[var(--text)] text-base">
                          {data.driver.name.charAt(0)}
                        </div>
                      )}
                    </div>
                    <div>
                      <h4 className="text-[var(--text)] font-bold text-sm">{data.driver.name}</h4>
                      <p className="text-[var(--text-muted)] text-xs mt-0.5">{data.driver.phone}</p>
                      <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        <ShieldCheck size={12} />
                        Professional Driver
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Pricing Right */}
          <div className="flex-1 flex flex-col gap-4 bg-[var(--sidebar)] p-4 sm:p-6 rounded-xl border border-[var(--accent)]/30">
            <h3 className="text-[var(--accent)] text-xs font-bold tracking-widest uppercase mb-2">Final Cost</h3>
            
            <div className="flex justify-between text-[var(--text)] text-xs sm:text-sm font-medium">
              <span className="text-[var(--text-muted)]">Vehicle ({pricing.rentalDays} days)</span>
              <span>LKR {pricing.vehicleTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            {pricing.driverTotal && pricing.driverTotal > 0 ? (
              <div className="flex justify-between text-[var(--accent)] text-xs sm:text-sm font-semibold">
                <span>Chauffeur Service ({pricing.rentalDays} days)</span>
                <span>LKR {pricing.driverTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-[var(--text)] text-xs sm:text-sm font-medium">
              <span className="text-[var(--text-muted)]">Extras ({(data.extras || []).length})</span>
              <span>LKR {pricing.extrasTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between text-[var(--text)] text-xs sm:text-sm font-medium">
              <span className="text-[var(--text-muted)]">Taxes & Fees</span>
              <span>LKR {pricing.taxes.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mt-3 pt-3 sm:mt-4 sm:pt-4 border-t border-[var(--border)] gap-1">
              <span className="text-[var(--text)] font-heading font-bold text-lg sm:text-xl">Total</span>
              <span className="text-[var(--accent)] font-black text-2xl sm:text-3xl">LKR {pricing.grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            
            <div className="mt-2 sm:mt-4 flex gap-2 items-start text-[11px] text-[var(--text-muted)] leading-tight">
              <ShieldAlert size={14} className="shrink-0 text-[var(--accent)]" />
              <p>Prices are securely calculated by the DRIVEX backend. By clicking confirm, you agree to the rental terms and conditions.</p>
            </div>
          </div>
        </div>
      ) : null}

      {error && (
        <div className="mt-6 flex items-center gap-2 text-red-500 bg-red-500/10 p-3 rounded-lg border border-red-500/20">
          <AlertCircle size={18} />
          <span className="text-xs sm:text-sm font-medium">{error}</span>
        </div>
      )}

      <div className="mt-6 sm:mt-10 pt-4 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-3">
        <button 
          onClick={prev} 
          disabled={submitting}
          className="text-[var(--text-muted)] hover:text-[var(--text)] transition-colors text-xs sm:text-sm font-bold uppercase tracking-wider disabled:opacity-50 py-2.5 text-center cursor-pointer"
        >
          BACK TO DETAILS
        </button>
        <Button 
          onClick={handleConfirm} 
          disabled={loadingPrice || submitting || !!error}
          className="w-full sm:w-auto px-6 sm:px-10 font-bold uppercase tracking-wider text-xs sm:text-sm rounded-lg"
        >
          {submitting ? 'CONFIRMING...' : 'CONFIRM BOOKING'}
        </Button>
      </div>
    </div>
  );
};
