import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { searchVehicles, type Vehicle, type SearchParams } from '../lib/api';
import { VehicleCard } from '../components/vehicles/VehicleCard';
import { Button } from '../components/ui/Button';

export const SearchPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [sortBy, setSortBy] = useState('recommended');

  useEffect(() => {
    const fetchVehicles = async () => {
      setLoading(true);
      
      const params: SearchParams = {
        pickupLocation: searchParams.get('pickupLocation') || '',
        returnLocation: searchParams.get('returnLocation') || '',
        pickupDate: searchParams.get('pickupDate') || '',
        pickupTime: searchParams.get('pickupTime') || '',
        returnDate: searchParams.get('returnDate') || '',
        returnTime: searchParams.get('returnTime') || '',
        category: category,
      };

      const results = await searchVehicles(params);
      
      let sorted = [...results];
      if (sortBy === 'price-low') sorted.sort((a, b) => a.pricePerDay - b.pricePerDay);
      if (sortBy === 'price-high') sorted.sort((a, b) => b.pricePerDay - a.pricePerDay);
      
      setVehicles(sorted);
      setLoading(false);
    };

    fetchVehicles();
  }, [searchParams, category, sortBy]);

  const updateFilters = () => {
    const newParams = new URLSearchParams(searchParams);
    if (category) newParams.set('category', category);
    else newParams.delete('category');
    
    setSearchParams(newParams);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] pt-32 pb-24 px-6 md:px-10 transition-colors duration-300">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row gap-10">
        
        {/* Sidebar Filters */}
        <aside className="w-full md:w-64 shrink-0">
          <div className="sticky top-32 bg-[var(--card)] p-6 rounded-2xl border border-[var(--border)] shadow-sm">
            <h2 className="text-xl font-heading font-bold text-[var(--text)] mb-6">Filters</h2>
            
            <div className="flex flex-col gap-6">
              {/* Category Filter */}
              <div>
                <label className="text-xs text-[var(--text-muted)] uppercase tracking-widest font-semibold mb-3 block">Category</label>
                <div className="flex flex-col gap-2">
                  {['suv', 'luxury', 'sport', 'sedan', 'compact', 'minivan'].map(cat => (
                    <label key={cat} className="flex items-center gap-3 cursor-pointer group">
                      <div className={`w-4 h-4 rounded-sm border flex items-center justify-center transition-colors ${category === cat ? 'bg-[var(--accent)] border-[var(--accent)]' : 'border-[var(--border)] group-hover:border-[var(--accent)]'}`}>
                        {category === cat && <div className="w-2 h-2 bg-[var(--text-inverse)] rounded-sm" />}
                      </div>
                      <span className="text-sm text-[var(--text)] uppercase">{cat}</span>
                      <input 
                        type="radio" 
                        name="category" 
                        value={cat} 
                        checked={category === cat}
                        onChange={(e) => setCategory(e.target.value)}
                        className="hidden"
                      />
                    </label>
                  ))}
                  <button 
                    onClick={() => setCategory('')} 
                    className="text-xs text-[var(--text-muted)] text-left mt-2 hover:text-[var(--text)] cursor-pointer"
                  >
                    Clear Category
                  </button>
                </div>
              </div>

              {/* Apply Button */}
              <Button onClick={updateFilters} className="w-full mt-4 rounded-lg">Apply Filters</Button>
            </div>
          </div>
        </aside>

        {/* Results Grid */}
        <main className="flex-1">
          <div className="flex justify-between items-center mb-8">
            <h1 className="text-3xl font-heading font-bold text-[var(--text)]">
              Available Vehicles
              <span className="text-[var(--text-muted)] text-lg ml-4 font-normal">{vehicles.length} found</span>
            </h1>
            
            <select 
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-[var(--card)] border border-[var(--border)] rounded-lg py-2 px-4 text-[var(--text)] text-sm focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="recommended">Recommended</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="newest">Newest Fleet</option>
            </select>
          </div>

          {loading ? (
            <div className="w-full h-64 flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : vehicles.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {vehicles.map(vehicle => (
                <VehicleCard key={vehicle.id} vehicle={vehicle} />
              ))}
            </div>
          ) : (
            <div className="bg-[var(--card)] rounded-2xl p-12 text-center border border-[var(--border)]">
              <h3 className="text-2xl font-heading text-[var(--text)] mb-4">No vehicles available</h3>
              <p className="text-[var(--text-muted)] mb-8 max-w-md mx-auto">
                We couldn't find any vehicles matching your exact criteria for the selected dates. 
                Please try adjusting your filters or changing your dates.
              </p>
              <Button variant="outline" onClick={() => window.history.back()}>Go Back</Button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
