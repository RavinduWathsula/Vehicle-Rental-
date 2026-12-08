import React, { useState } from 'react';
import { type BookingPayload } from '../../../lib/api';
import { Button } from '../../ui/Button';
import { AlertCircle, User, Mail, Phone, FileText } from 'lucide-react';

interface Props {
  data: Partial<BookingPayload>;
  updateData: (d: Partial<BookingPayload>) => void;
  prev: () => void;
  next: () => void;
}

export const StepDetails: React.FC<Props> = ({ data, updateData, prev, next }) => {
  const [error, setError] = useState('');
  
  const customer = data.customer || {
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    licenseNumber: ''
  };

  // Auto-populate customer information from active session if available
  React.useEffect(() => {
    if (!customer.firstName && !customer.email) {
      try {
        const storedUser = localStorage.getItem('drivex_user');
        if (storedUser) {
          const u = JSON.parse(storedUser);
          const fullName = u.name || '';
          const parts = fullName.trim().split(' ');
          updateData({
            customer: {
              firstName: customer.firstName || parts[0] || 'Guest',
              lastName: customer.lastName || parts.slice(1).join(' ') || 'Customer',
              email: customer.email || u.email || '',
              phone: customer.phone || u.phone || '+94 77 123 4567',
              licenseNumber: customer.licenseNumber || u.license_number || u.licenseNumber || 'DL-9948201'
            }
          });
        }
      } catch (e) {}
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    updateData({
      customer: {
        ...customer,
        [e.target.name]: e.target.value
      }
    });
    setError('');
  };

  const handleNext = () => {
    if (!customer.firstName || !customer.lastName || !customer.email || !customer.phone || !customer.licenseNumber) {
      setError('Please fill in all details, including your driver\'s license number.');
      return;
    }
    
    if (!/^\S+@\S+\.\S+$/.test(customer.email)) {
      setError('Please enter a valid email address.');
      return;
    }

    next();
  };

  const inputClass = "w-full bg-[var(--sidebar)] border border-[var(--border)] rounded-lg py-3 pl-10 pr-4 text-[var(--text)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-colors text-sm";

  return (
    <div className="flex flex-col h-full">
      <h2 className="text-xl sm:text-2xl font-heading font-bold text-[var(--text)] mb-2">Driver Details</h2>
      <p className="text-[var(--text-muted)] mb-6 sm:mb-8 text-xs sm:text-sm">Please provide the primary driver's information.</p>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 content-start">
        <div className="flex flex-col gap-2">
          <label className="text-xs text-[var(--text-muted)] uppercase tracking-widest font-semibold">First Name</label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--accent)]" size={18} />
            <input 
              type="text" 
              name="firstName"
              value={customer.firstName}
              onChange={handleChange}
              placeholder="John" 
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs text-[var(--text-muted)] uppercase tracking-widest font-semibold">Last Name</label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--accent)]" size={18} />
            <input 
              type="text" 
              name="lastName"
              value={customer.lastName}
              onChange={handleChange}
              placeholder="Doe" 
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 md:col-span-2">
          <label className="text-xs text-[var(--text-muted)] uppercase tracking-widest font-semibold">Email Address</label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--accent)]" size={18} />
            <input 
              type="email" 
              name="email"
              value={customer.email}
              onChange={handleChange}
              placeholder="john.doe@example.com" 
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs text-[var(--text-muted)] uppercase tracking-widest font-semibold">Phone Number</label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--accent)]" size={18} />
            <input 
              type="tel" 
              name="phone"
              value={customer.phone}
              onChange={handleChange}
              placeholder="+94 77 000 0000" 
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs text-[var(--text-muted)] uppercase tracking-widest font-semibold">Driver's License No.</label>
          <div className="relative">
            <FileText className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--accent)]" size={18} />
            <input 
              type="text" 
              name="licenseNumber"
              value={customer.licenseNumber}
              onChange={handleChange}
              placeholder="D12345678" 
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-6 flex items-center gap-2 text-red-500 bg-red-500/10 p-3 rounded-lg border border-red-500/20">
          <AlertCircle size={18} />
          <span className="text-xs sm:text-sm font-medium">{error}</span>
        </div>
      )}

      <div className="mt-6 sm:mt-10 pt-4 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-3">
        <button onClick={prev} className="text-[var(--text-muted)] hover:text-[var(--text)] transition-colors text-xs sm:text-sm font-bold uppercase tracking-wider py-2.5 text-center cursor-pointer">
          BACK TO EXTRAS
        </button>
        <Button onClick={handleNext} className="w-full sm:w-auto px-6 sm:px-10 font-bold uppercase tracking-wider text-xs sm:text-sm rounded-lg">
          REVIEW BOOKING
        </Button>
      </div>
    </div>
  );
};
