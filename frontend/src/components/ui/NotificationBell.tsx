import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Trash2,
  X,
  CalendarCheck,
  Banknote,
  Sparkles,
  ShieldCheck,
  Send,
  Megaphone,
  Clock
} from 'lucide-react';
import { apiFetch } from '../../services/api';

export interface AppNotification {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: 'booking' | 'payment' | 'system' | 'promotion';
  is_read: boolean | number;
  created_at: string;
}

interface NotificationBellProps {
  isAdmin?: boolean;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ isAdmin = false }) => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastType, setBroadcastType] = useState<'promotion' | 'system'>('promotion');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [broadcastFeedback, setBroadcastFeedback] = useState('');
  const [panelPos, setPanelPos] = useState<{ top: number; right: number }>({ top: 72, right: 16 });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const updatePanelPosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const top = Math.round(rect.bottom + 10);
    const right = Math.max(12, Math.round(window.innerWidth - rect.right));
    setPanelPos({ top, right });
  }, []);

  const fetchNotifications = useCallback(async (silent = true) => {
    const token = localStorage.getItem('drivex_token');
    if (!token) return;
    try {
      if (!silent) setLoading(true);
      const res = await apiFetch('/notifications');
      if (res?.success && res?.data) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch (err) {
      // Silently ignore when unauthenticated or offline
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications(false);

    const interval = setInterval(() => {
      fetchNotifications(true);
    }, 20000);

    const handleRefreshEvent = () => fetchNotifications(true);
    window.addEventListener('notifications-updated', handleRefreshEvent);

    return () => {
      clearInterval(interval);
      window.removeEventListener('notifications-updated', handleRefreshEvent);
    };
  }, [fetchNotifications]);

  // Reposition & close on outside click
  useEffect(() => {
    if (!isOpen) return;
    updatePanelPosition();

    const handleResize = () => updatePanelPosition();
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        panelRef.current &&
        !panelRef.current.contains(target) &&
        buttonRef.current &&
        !buttonRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, updatePanelPosition]);

  const handleToggle = () => {
    const next = !isOpen;
    if (next) {
      updatePanelPosition();
      fetchNotifications(false);
    }
    setIsOpen(next);
  };

  const handleMarkAsRead = async (notif: AppNotification) => {
    const isUnread = !notif.is_read;
    if (isUnread) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await apiFetch(`/notifications/${notif.id}/read`, { method: 'PUT' });
      } catch (err) {}
    }

    setIsOpen(false);
    if (notif.type === 'booking' || notif.type === 'payment') {
      navigate(isAdmin ? '/admin/bookings' : '/dashboard/bookings');
    } else if (isAdmin && notif.title.toLowerCase().includes('maintenance')) {
      navigate('/admin/maintenance');
    } else if (isAdmin && notif.title.toLowerCase().includes('customer')) {
      navigate('/admin/customers');
    } else if (!isAdmin && notif.type === 'promotion') {
      navigate('/dashboard/vehicles');
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    try {
      await apiFetch('/notifications/read-all', { method: 'PUT' });
    } catch (err) {}
  };

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = notifications.find((n) => n.id === id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (target && !target.is_read) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    try {
      await apiFetch(`/notifications/${id}`, { method: 'DELETE' });
    } catch (err) {}
  };

  const handleClearAll = async () => {
    setNotifications([]);
    setUnreadCount(0);
    try {
      await apiFetch('/notifications', { method: 'DELETE' });
    } catch (err) {}
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMsg.trim()) return;
    setSendingBroadcast(true);
    setBroadcastFeedback('');
    try {
      const res = await apiFetch('/notifications/broadcast', {
        method: 'POST',
        body: JSON.stringify({
          title: broadcastTitle.trim(),
          message: broadcastMsg.trim(),
          type: broadcastType
        })
      });
      if (res?.success) {
        setBroadcastTitle('');
        setBroadcastMsg('');
        setBroadcastFeedback(res.message || 'Broadcast sent!');
        fetchNotifications(true);
        setTimeout(() => {
          setShowBroadcast(false);
          setBroadcastFeedback('');
        }, 1200);
      }
    } catch (err: any) {
      setBroadcastFeedback(err?.message || 'Failed to send broadcast.');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const formatRelativeTime = (dateStr: string) => {
    try {
      const diffMs = Date.now() - new Date(dateStr).getTime();
      const mins = Math.floor(diffMs / 60000);
      if (mins < 1) return 'Just now';
      if (mins < 60) return `${mins}m ago`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return `${hrs}h ago`;
      const days = Math.floor(hrs / 24);
      if (days < 7) return `${days}d ago`;
      return new Date(dateStr).toLocaleDateString();
    } catch {
      return '';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'booking':
        return { Icon: CalendarCheck, color: 'text-cyan-500 bg-cyan-500/15 border-cyan-500/30' };
      case 'payment':
        return { Icon: Banknote, color: 'text-emerald-500 bg-emerald-500/15 border-emerald-500/30' };
      case 'promotion':
        return { Icon: Sparkles, color: 'text-purple-500 bg-purple-500/15 border-purple-500/30' };
      default:
        return { Icon: ShieldCheck, color: 'text-amber-500 bg-amber-500/15 border-amber-500/30' };
    }
  };

  const visibleNotifications =
    filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications;

  return (
    <div className="relative">
      {/* Trigger Bell Button */}
      <button
        ref={buttonRef}
        onClick={handleToggle}
        className="relative w-9 h-9 sm:w-10 sm:h-10 bg-[var(--card)] hover:bg-[var(--card-hover)] border border-[var(--border)] hover:border-[var(--accent)] rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] transition-all shadow-sm cursor-pointer"
        title="Notifications"
        aria-label="Notifications"
      >
        <Bell size={17} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[var(--accent)] text-[var(--text-inverse)] text-[10px] font-black rounded-full flex items-center justify-center border-2 border-[var(--bg)] shadow-sm animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Portal Dropdown Notification Center (always above all page layers) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                ref={panelRef}
                initial={{ opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.18 }}
                style={{
                  top: `${panelPos.top}px`,
                  right: `${panelPos.right}px`
                }}
                className="fixed w-[calc(100vw-24px)] sm:w-96 max-w-md bg-[var(--sidebar)] border border-[var(--border)] rounded-2xl shadow-2xl z-[9999] overflow-hidden"
              >
                {/* Header */}
                <div className="p-4 border-b border-[var(--border)] bg-[var(--sidebar)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black uppercase tracking-wider text-[var(--text)]">
                      Notifications
                    </h3>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 text-[10px] font-black rounded-full bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30">
                        {unreadCount} new
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isAdmin && (
                      <button
                        onClick={() => setShowBroadcast(!showBroadcast)}
                        className={`p-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          showBroadcast
                            ? 'bg-[var(--accent)] text-[var(--text-inverse)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--card-hover)]'
                        }`}
                        title="Broadcast Announcement to Customers"
                      >
                        <Megaphone size={15} />
                      </button>
                    )}
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--card-hover)] transition-colors cursor-pointer"
                        title="Mark all as read"
                      >
                        <CheckCheck size={15} />
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button
                        onClick={handleClearAll}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                        title="Clear all notifications"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                    <button
                      onClick={() => setIsOpen(false)}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--card-hover)] transition-colors cursor-pointer"
                      title="Close"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>

                {/* Admin Broadcast Composer */}
                <AnimatePresence>
                  {isAdmin && showBroadcast && (
                    <motion.form
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      onSubmit={handleSendBroadcast}
                      className="p-4 border-b border-[var(--border)] bg-[var(--bg)] space-y-2.5 overflow-hidden"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-widest text-[var(--accent)]">
                          Broadcast to Customers
                        </span>
                        <select
                          value={broadcastType}
                          onChange={(e) => setBroadcastType(e.target.value as 'promotion' | 'system')}
                          className="text-[10px] font-bold uppercase bg-[var(--sidebar)] border border-[var(--border)] rounded px-2 py-0.5 text-[var(--text)]"
                        >
                          <option value="promotion">Promotion</option>
                          <option value="system">System Alert</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        required
                        value={broadcastTitle}
                        onChange={(e) => setBroadcastTitle(e.target.value)}
                        placeholder="Notification title..."
                        className="w-full bg-[var(--sidebar)] border border-[var(--border)] rounded-lg px-3 py-1.5 text-xs text-[var(--text)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                      />
                      <textarea
                        required
                        rows={2}
                        value={broadcastMsg}
                        onChange={(e) => setBroadcastMsg(e.target.value)}
                        placeholder="Message to all active customers..."
                        className="w-full bg-[var(--sidebar)] border border-[var(--border)] rounded-lg px-3 py-1.5 text-xs text-[var(--text)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none"
                      />
                      {broadcastFeedback && (
                        <p className="text-[11px] font-semibold text-emerald-500">{broadcastFeedback}</p>
                      )}
                      <button
                        type="submit"
                        disabled={sendingBroadcast}
                        className="w-full py-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs uppercase tracking-wider rounded-lg flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <Send size={13} />
                        {sendingBroadcast ? 'Sending...' : 'Send Broadcast'}
                      </button>
                    </motion.form>
                  )}
                </AnimatePresence>

                {/* Filter Tabs */}
                <div className="px-4 py-2 border-b border-[var(--border)] flex items-center gap-2 bg-[var(--bg)]">
                  <button
                    onClick={() => setFilter('all')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                      filter === 'all'
                        ? 'bg-[var(--accent)] text-[var(--text-inverse)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    All ({notifications.length})
                  </button>
                  <button
                    onClick={() => setFilter('unread')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                      filter === 'unread'
                        ? 'bg-[var(--accent)] text-[var(--text-inverse)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    Unread ({unreadCount})
                  </button>
                </div>

                {/* Notification List */}
                <div className="max-h-[380px] overflow-y-auto divide-y divide-[var(--border)]/60 bg-[var(--sidebar)]">
                  {loading && notifications.length === 0 ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2">
                      <div className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs text-[var(--text-muted)]">Loading alerts...</span>
                    </div>
                  ) : visibleNotifications.length > 0 ? (
                    visibleNotifications.map((notif) => {
                      const { Icon, color } = getTypeIcon(notif.type);
                      const unread = !notif.is_read;

                      return (
                        <div
                          key={notif.id}
                          onClick={() => handleMarkAsRead(notif)}
                          className={`p-3.5 sm:p-4 flex items-start gap-3 cursor-pointer transition-colors group relative ${
                            unread
                              ? 'bg-[var(--accent)]/[0.08] hover:bg-[var(--accent)]/[0.12]'
                              : 'hover:bg-[var(--card-hover)]'
                          }`}
                        >
                          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${color}`}>
                            <Icon size={16} />
                          </div>

                          <div className="flex-1 min-w-0 pr-5">
                            <div className="flex items-center gap-1.5">
                              {unread && (
                                <span className="w-2 h-2 rounded-full bg-[var(--accent)] shrink-0" />
                              )}
                              <h4 className={`text-xs font-bold truncate ${unread ? 'text-[var(--text)]' : 'text-[var(--text)]/80'}`}>
                                {notif.title}
                              </h4>
                            </div>
                            <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug line-clamp-2">
                              {notif.message}
                            </p>
                            <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)] font-mono mt-1.5">
                              <Clock size={10} />
                              <span>{formatRelativeTime(notif.created_at)}</span>
                            </div>
                          </div>

                          <button
                            onClick={(e) => handleDelete(notif.id, e)}
                            className="absolute top-3 right-3 p-1 text-[var(--text-muted)] hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity rounded cursor-pointer"
                            title="Dismiss"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      );
                    })
                  ) : (
                    <div className="py-12 px-6 text-center space-y-2">
                      <div className="w-12 h-12 rounded-full bg-[var(--card)] border border-[var(--border)] flex items-center justify-center mx-auto text-[var(--text-muted)]">
                        <Bell size={20} />
                      </div>
                      <p className="text-xs font-bold text-[var(--text)] uppercase tracking-wider">
                        {filter === 'unread' ? 'All caught up!' : 'No notifications yet'}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                        {isAdmin
                          ? 'New bookings, customer signups, cancellations, and maintenance alerts will appear here.'
                          : 'Booking confirmations, status updates, and VIP offers will appear here.'}
                      </p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
