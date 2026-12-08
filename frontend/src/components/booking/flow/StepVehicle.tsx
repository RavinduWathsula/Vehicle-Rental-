import React from 'react';
import { type Vehicle } from '../../../lib/api';
import { Button } from '../../ui/Button';
import { Users, Fuel, Settings } from 'lucide-react';

interface Props {
  vehicle: Vehicle;
  prev: () => void;
  next: () => void;
}

export const StepVehicle: React.FC<Props> = ({ vehicle, prev, next }) => {
  const rawPrice = Number(vehicle.pricePerDay || 0);
  const priceLKR = rawPrice < 1000 ? rawPrice * 300 : rawPrice;

  return (
    <div className="flex flex-col h-full">
      <h2 className="text-xl sm:text-2xl font-heading font-bold text-[var(--text)] mb-2">Confirm Vehicle</h2>
      <p className="text-[var(--text-muted)] mb-6 sm:mb-8 text-xs sm:text-sm">Review your selected vehicle before proceeding.</p>

      <div className="flex-1 flex flex-col md:flex-row gap-6 sm:gap-8 items-center bg-[var(--sidebar)] p-4 sm:p-6 rounded-xl border border-[var(--border)]">
        <div className="w-full md:w-1/2 aspect-video bg-black/20 rounded-lg overflow-hidden relative border border-[var(--border)]">
          <img 
            src={vehicle.imageUrl} 
            alt={vehicle.name}
            className="w-full h-full object-cover"
          />
        </div>
        
        <div className="w-full md:w-1/2 flex flex-col gap-4">
          <div>
            <span className="text-[var(--accent)] text-xs font-bold tracking-widest uppercase block mb-1">
              {vehicle.category}
            </span>
            <h3 className="text-2xl sm:text-3xl font-heading font-bold text-[var(--text)]">{vehicle.name}</h3>
            <p className="text-[var(--text-muted)] text-sm">{vehicle.brand}</p>
          </div>

          <div className="flex flex-wrap gap-4 mt-1 py-3 sm:py-4 border-y border-[var(--border)] text-[var(--text-muted)] text-xs sm:text-sm font-medium">
            <div className="flex items-center gap-1.5">
              <Users size={16} className="text-[var(--accent)]" />
              <span>{vehicle.seats} Seats</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Settings size={16} className="text-[var(--accent)]" />
              <span>{vehicle.transmission}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Fuel size={16} className="text-[var(--accent)]" />
              <span>{vehicle.fuel}</span>
            </div>
          </div>

          <div className="mt-1">
            <span className="text-2xl sm:text-3xl font-black text-[var(--accent)]">LKR {priceLKR.toLocaleString()}</span>
            <span className="text-[var(--text-muted)] text-xs sm:text-sm ml-2">/ day</span>
          </div>
        </div>
      </div>

      <div className="mt-6 sm:mt-10 pt-4 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-3">
        <button onClick={prev} className="text-[var(--text-muted)] hover:text-[var(--text)] transition-colors text-xs sm:text-sm font-bold uppercase tracking-wider py-2.5 text-center cursor-pointer">
          BACK TO JOURNEY
        </button>
        <Button onClick={next} className="w-full sm:w-auto px-6 sm:px-10 font-bold uppercase tracking-wider text-xs sm:text-sm rounded-lg">
          CONTINUE TO EXTRAS
        </Button>
      </div>
    </div>
  );
};
