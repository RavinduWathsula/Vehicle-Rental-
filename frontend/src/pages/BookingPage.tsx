import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getVehicleById, type Vehicle, type BookingPayload } from '../lib/api';

import { StepJourney } from '../components/booking/flow/StepJourney';
import { StepVehicle } from '../components/booking/flow/StepVehicle';
import { StepExtras } from '../components/booking/flow/StepExtras';
import { StepDetails } from '../components/booking/flow/StepDetails';
import { StepConfirm } from '../components/booking/flow/StepConfirm';

export type BookingStep = 1 | 2 | 3 | 4 | 5;

const steps = [
  { num: 1, label: 'JOURNEY' },
  { num: 2, label: 'VEHICLE' },
  { num: 3, label: 'EXTRAS' },
  { num: 4, label: 'DETAILS' },
  { num: 5, label: 'CONFIRM' },
];

export const BookingPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const stateData = (location.state as any) || {};
  const isDashboard = location.pathname.startsWith('/dashboard');

  const [currentStep, setCurrentStep] = useState<BookingStep>(1);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Sensible default dates: tomorrow and 3 days later
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const threeDaysLater = new Date(Date.now() + 86400000 * 4).toISOString().split('T')[0];

  // Global Booking State
  const [bookingData, setBookingData] = useState<Partial<BookingPayload>>({
    vehicleId: id,
    pickupLocation: stateData.pickupLocation || 'Downtown Headquarters',
    returnLocation: stateData.returnLocation || 'Downtown Headquarters',
    pickupDate: stateData.pickupDate || tomorrow,
    returnDate: stateData.returnDate || threeDaysLater,
    pickupTime: stateData.pickupTime || '10:00',
    returnTime: stateData.returnTime || '10:00',
    extras: stateData.selectedExtras || [],
    driverId: stateData.driverId || null,
  });

  // Check user authentication - require registration before booking
  useEffect(() => {
    const token = localStorage.getItem('drivex_token');
    const user = localStorage.getItem('drivex_user');
    if (!token && !user) {
      navigate('/register', {
        replace: true,
        state: { message: 'Registration required: Please create an account or sign in before completing a vehicle reservation.' }
      });
    }
  }, [navigate]);

  useEffect(() => {
    const fetchVehicle = async () => {
      if (!id) {
        navigate(isDashboard ? '/dashboard/vehicles' : '/vehicles');
        return;
      }
      setLoading(true);
      setLoadError(null);
      try {
        const data = await getVehicleById(id);
        if (data) {
          setVehicle(data);
          setBookingData(prev => ({ ...prev, vehicleId: data.id }));
        } else {
          setLoadError(`Unable to find vehicle "${id}". It may be temporarily unavailable.`);
        }
      } catch (err: any) {
        setLoadError(err.message || 'Error loading vehicle.');
      } finally {
        setLoading(false);
      }
    };
    fetchVehicle();
  }, [id, navigate, isDashboard]);

  const nextStep = () => setCurrentStep(prev => Math.min(prev + 1, 5) as BookingStep);
  const prevStep = () => setCurrentStep(prev => Math.max(prev - 1, 1) as BookingStep);

  const updateData = (data: Partial<BookingPayload>) => {
    setBookingData(prev => ({ ...prev, ...data }));
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] bg-[var(--bg)] flex items-center justify-center pt-12">
        <div className="w-12 h-12 border-4 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (loadError && !vehicle) {
    return (
      <div className="min-h-[60vh] bg-[var(--bg)] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-[var(--card)] border border-[var(--border)] flex items-center justify-center mb-4 text-[var(--accent)] font-black text-xl">
          !
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text)] mb-2">{loadError}</h2>
        <p className="text-[var(--text-muted)] text-sm mb-6 max-w-md">The requested vehicle could not be loaded into the reservation engine.</p>
        <button 
          onClick={() => navigate(isDashboard ? '/dashboard/vehicles' : '/vehicles')}
          className="px-6 py-2.5 rounded-lg bg-[var(--accent)] text-[var(--text-inverse)] font-bold uppercase tracking-wider text-xs hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
        >
          Return to Fleet
        </button>
      </div>
    );
  }

  if (!vehicle) return null;

  return (
    <div className={`min-h-screen bg-[var(--bg)] text-[var(--text)] transition-colors duration-300 ${isDashboard ? 'pt-4 pb-16 px-2 sm:px-6' : 'pt-24 sm:pt-32 pb-16 sm:pb-24 px-4 sm:px-6 md:px-10'}`}>
      <div className="max-w-4xl mx-auto">
        
        {/* Progress Header */}
        <div className="mb-8 sm:mb-12">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-heading font-black text-[var(--text)] tracking-tight">
              Complete your <span className="text-[var(--accent)]">Booking.</span>
            </h1>
            <span className="text-xs font-bold text-[var(--accent)] uppercase tracking-widest sm:hidden">
              Step {currentStep} / 5
            </span>
          </div>
          
          <div className="flex items-center justify-between relative px-2">
            <div className="absolute left-2 right-2 top-3.5 sm:top-4 h-px bg-[var(--border)] z-0" />
            <div 
              className="absolute left-2 top-3.5 sm:top-4 h-0.5 bg-[var(--accent)] z-0 transition-all duration-500 ease-out" 
              style={{ width: `${((currentStep - 1) / 4) * 96}%` }} 
            />
            
            {steps.map(step => (
              <div key={step.num} className="relative z-10 flex flex-col items-center gap-2 bg-[var(--bg)] px-2 sm:px-3 transition-colors duration-300">
                <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-bold transition-all duration-300 ${
                  currentStep >= step.num 
                    ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-md shadow-[var(--accent)]/30' 
                    : 'bg-[var(--card)] text-[var(--text-muted)] border border-[var(--border)]'
                }`}>
                  {step.num}
                </div>
                <span className={`text-[11px] font-bold tracking-widest hidden md:block ${
                  currentStep >= step.num ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'
                }`}>
                  {step.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Dynamic Step Content */}
        <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] overflow-hidden relative min-h-[460px] sm:min-h-[500px] shadow-xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="p-5 sm:p-8 md:p-12 h-full flex flex-col"
            >
              {currentStep === 1 && (
                <StepJourney data={bookingData} updateData={updateData} next={nextStep} />
              )}
              {currentStep === 2 && (
                <StepVehicle vehicle={vehicle} prev={prevStep} next={nextStep} />
              )}
              {currentStep === 3 && (
                <StepExtras data={bookingData} updateData={updateData} prev={prevStep} next={nextStep} />
              )}
              {currentStep === 4 && (
                <StepDetails data={bookingData} updateData={updateData} prev={prevStep} next={nextStep} />
              )}
              {currentStep === 5 && (
                <StepConfirm data={bookingData as BookingPayload} vehicle={vehicle} prev={prevStep} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

      </div>
    </div>
  );
};
