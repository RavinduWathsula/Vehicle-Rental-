import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { type Vehicle, calculateBookingPrice, type BookingCalculationResponse, getExtras, type Extra } from '../../lib/api';

interface BookingSummaryProps {
  vehicle: Vehicle;
  pickupDate: string;
  setPickupDate: (d: string) => void;
  returnDate: string;
  setReturnDate: (d: string) => void;
}

export const BookingSummary: React.FC<BookingSummaryProps> = ({ 
  vehicle, 
  pickupDate, 
  setPickupDate, 
  returnDate, 
  setReturnDate 
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isDashboard = location.pathname.startsWith('/dashboard');
  const [pricing, setPricing] = useState<BookingCalculationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [availableExtras, setAvailableExtras] = useState<Extra[]>([]);
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);
  const [needsDriver, setNeedsDriver] = useState(false);

  useEffect(() => {
    const fetchAvailableExtras = async () => {
      try {
        const extras = await getExtras();
        setAvailableExtras(extras);
      } catch (err) {
        console.error('Failed to fetch extras', err);
      }
    };
    fetchAvailableExtras();
  }, []);

  useEffect(() => {
    if (!pickupDate || !returnDate) return;

    const fetchPricing = async () => {
      setLoading(true);
      setError('');
      try {
        const result = await calculateBookingPrice({
          vehicleId: vehicle.id,
          pickupDate,
          returnDate,
          extras: selectedExtras,
          driverId: needsDriver ? 'req_driver' : null
        });
        setPricing(result);
      } catch (err) {
        setError('Failed to calculate pricing. Please ensure dates are valid.');
      } finally {
        setLoading(false);
      }
    };

    fetchPricing();
  }, [vehicle.id, pickupDate, returnDate, selectedExtras, needsDriver]);

  const handleToggleExtra = (extraId: string) => {
    setSelectedExtras(prev => 
      prev.includes(extraId) ? prev.filter(id => id !== extraId) : [...prev, extraId]
    );
  };

  const handleBookNow = () => {
    const target = isDashboard ? `/dashboard/booking/${vehicle.id}` : `/booking/${vehicle.id}`;
    navigate(target, { 
      state: { pickupDate, returnDate, selectedExtras, needsDriver }
    });
  };

  return (
    <div className="bg-[var(--card)] rounded-2xl p-5 sm:p-6 md:p-8 border border-[var(--border)] shadow-lg">
      <h3 className="text-lg sm:text-xl font-black text-[var(--text)] mb-5 sm:mb-6 uppercase tracking-widest italic">Book Your Journey</h3>

      {/* Date Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-6 sm:mb-8">
        <div>
          <label className="block text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest mb-2">Pickup Date</label>
          <input 
            type="date" 
            value={pickupDate}
            onChange={(e) => setPickupDate(e.target.value)}
            className="w-full bg-[var(--sidebar)] border border-[var(--border)] rounded-lg px-4 py-3 text-[var(--text)] focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all text-sm outline-none"
            min={new Date().toISOString().split('T')[0]}
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest mb-2">Return Date</label>
          <input 
            type="date" 
            value={returnDate}
            onChange={(e) => setReturnDate(e.target.value)}
            className="w-full bg-[var(--sidebar)] border border-[var(--border)] rounded-lg px-4 py-3 text-[var(--text)] focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-all text-sm outline-none"
            min={pickupDate || new Date().toISOString().split('T')[0]}
          />
        </div>
      </div>

      {/* Driver Toggle */}
      <div className="mb-6">
        <label className="flex items-center gap-3 cursor-pointer group">
          <div className={`w-5 h-5 rounded flex items-center justify-center border transition-colors shrink-0 ${needsDriver ? 'bg-[var(--accent)] border-[var(--accent)]' : 'border-[var(--border)] group-hover:border-[var(--accent)]'}`}>
            {needsDriver && <svg className="w-3 h-3 text-[var(--text-inverse)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
          </div>
          <input type="checkbox" className="hidden" checked={needsDriver} onChange={() => setNeedsDriver(!needsDriver)} />
          <span className="text-xs sm:text-sm text-[var(--text)] font-medium select-none">Include Professional Chauffeur</span>
        </label>
      </div>

      {/* Extras Selection */}
      {availableExtras.length > 0 && (
        <div className="mb-6 sm:mb-8">
          <label className="block text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest mb-3">Optional Extras</label>
          <div className="space-y-3">
            {availableExtras.map(extra => (
              <label key={extra.id} className="flex items-center justify-between cursor-pointer group gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-5 h-5 rounded flex items-center justify-center border transition-colors shrink-0 ${selectedExtras.includes(extra.id) ? 'bg-[var(--accent)] border-[var(--accent)]' : 'border-[var(--border)] group-hover:border-[var(--accent)]'}`}>
                    {selectedExtras.includes(extra.id) && <svg className="w-3 h-3 text-[var(--text-inverse)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                  </div>
                  <span className="text-xs sm:text-sm text-[var(--text)] select-none truncate">{extra.name}</span>
                </div>
                <span className="text-[11px] sm:text-xs text-[var(--accent)] font-semibold tracking-wider shrink-0">+LKR {Number(extra.pricePerDay || extra.price).toLocaleString()}/day</span>
                <input type="checkbox" className="hidden" checked={selectedExtras.includes(extra.id)} onChange={() => handleToggleExtra(extra.id)} />
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Pricing Breakdown (Backend Driven) */}
      <div className="bg-[var(--sidebar)] rounded-xl p-4 sm:p-5 border border-[var(--border)] mb-6 sm:mb-8">
        {(!pickupDate || !returnDate) ? (
          <p className="text-[var(--text-muted)] text-center text-xs sm:text-sm uppercase tracking-widest py-4">Select dates to view pricing</p>
        ) : loading ? (
          <div className="flex justify-center py-6">
            <div className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : error ? (
          <p className="text-red-500 text-xs sm:text-sm text-center py-4">{error}</p>
        ) : pricing ? (
          <div className="space-y-3 text-xs sm:text-sm">
            <div className="flex justify-between text-[var(--text)]">
              <span className="text-[var(--text-muted)]">Vehicle Rate ({pricing.rentalDays} days)</span>
              <span className="font-semibold">LKR {pricing.vehicleTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            
            {pricing.driverTotal && pricing.driverTotal > 0 ? (
              <div className="flex justify-between text-[var(--text)]">
                <span className="text-[var(--text-muted)]">Chauffeur Service</span>
                <span className="font-semibold">LKR {pricing.driverTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            ) : null}

            {pricing.extrasTotal > 0 && (
              <div className="flex justify-between text-[var(--text)]">
                <span className="text-[var(--text-muted)]">Optional Extras</span>
                <span className="font-semibold">LKR {pricing.extrasTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            )}
            
            <div className="flex justify-between text-[var(--text-muted)] text-[11px] sm:text-xs">
              <span>Taxes & Fees</span>
              <span>LKR {pricing.taxes.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            
            <div className="pt-3 sm:pt-4 mt-2 border-t border-[var(--border)] flex flex-col sm:flex-row justify-between items-start sm:items-end gap-1">
              <div>
                <span className="block text-[var(--text-muted)] text-[11px] sm:text-xs uppercase tracking-widest mb-0.5">Estimated Total</span>
                <span className="text-[var(--text)] font-black text-xl sm:text-2xl">LKR {pricing.grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <button 
        onClick={handleBookNow}
        disabled={!pricing || loading || !!error}
        className="w-full py-3.5 sm:py-4 bg-[var(--accent)] text-[var(--text-inverse)] font-black uppercase tracking-widest text-xs sm:text-sm rounded-xl hover:bg-[var(--accent-hover)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-lg active:scale-[0.99] cursor-pointer"
      >
        Book This Vehicle
      </button>
    </div>
  );
};
