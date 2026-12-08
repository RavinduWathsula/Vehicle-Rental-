import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle, Home, FileText } from 'lucide-react';
import { Button } from '../components/ui/Button';

export const ConfirmationPage = () => {
  const { referenceId } = useParams<{ referenceId: string }>();

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] pt-32 pb-24 px-6 md:px-10 flex items-center justify-center transition-colors duration-300">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="w-full max-w-2xl bg-[var(--card)] rounded-2xl p-8 md:p-12 text-center border border-[var(--accent)]/30 shadow-xl relative overflow-hidden"
      >
        {/* Decorative background glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-32 bg-[var(--accent)]/15 blur-[100px] -z-10" />

        <motion.div 
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 200, damping: 20 }}
          className="w-20 h-20 bg-[var(--accent)] rounded-full mx-auto flex items-center justify-center mb-8 shadow-lg shadow-[var(--accent)]/30"
        >
          <CheckCircle size={40} className="text-[var(--text-inverse)]" />
        </motion.div>

        <h1 className="text-4xl md:text-5xl font-heading font-bold text-[var(--text)] mb-2 tracking-tight">
          JOURNEY CONFIRMED
        </h1>
        <p className="text-[var(--text-muted)] mb-10 text-lg font-light">
          Your premium vehicle has been successfully reserved.
        </p>

        <div className="bg-[var(--sidebar)] border border-[var(--border)] rounded-xl p-6 mb-10 max-w-sm mx-auto">
          <p className="text-xs text-[var(--text-muted)] uppercase tracking-widest font-bold mb-1">Booking Reference</p>
          <p className="text-3xl font-mono text-[var(--accent)] font-bold tracking-wider">{referenceId}</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link to="/">
            <Button variant="outline" className="w-full sm:w-auto px-8 py-6 flex items-center gap-2 rounded-lg">
              <Home size={18} />
              RETURN HOME
            </Button>
          </Link>
          <Link to="/dashboard/bookings">
            <Button className="w-full sm:w-auto px-8 py-6 flex items-center gap-2 rounded-lg">
              <FileText size={18} />
              VIEW MY BOOKING
            </Button>
          </Link>
        </div>
      </motion.div>
    </div>
  );
};
