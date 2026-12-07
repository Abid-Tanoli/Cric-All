import React, { useEffect, useState } from 'react';
import { Icon } from "@shared/ui/icons";

const ToastNotifications = ({ events = [] }) => {
  const [visibleToasts, setVisibleToasts] = useState([]);

  useEffect(() => {
    if (events.length > 0) {
      const newEvent = events[events.length - 1];
      const id = Date.now();
      
      setVisibleToasts(prev => [...prev.slice(-3), { ...newEvent, id }]);
      
      setTimeout(() => {
        setVisibleToasts(prev => prev.filter(t => t.id !== id));
      }, 4000);
    }
  }, [events]);

  const getToastStyle = (type) => {
    switch (type) {
      case 'wicket':
        return 'bg-ball-wicket border-ball-wicket text-ball-wicket-foreground';
      case 'four':
        return 'bg-ball-four border-ball-four text-ball-four-foreground';
      case 'six':
        return 'bg-ball-six border-ball-six text-ball-six-foreground';
      case '50':
      case '100':
        return 'bg-primary border-warning text-primary-foreground';
      case 'over':
        return 'bg-night border-night text-night-foreground';
      case 'innings':
        return 'bg-link border-link text-link-foreground';
      case 'result':
        return 'bg-success border-success text-success-foreground';
      case 'drs':
        return 'bg-night border-night text-night-foreground';
      default:
        return 'bg-night border-input text-night-foreground';
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case 'wicket': return 'out';
      case 'four': return 'bat';
      case 'six': return 'six';
      case '50': return 'award';
      case '100': return 'award';
      case 'over': return 'chart';
      case 'innings': return 'swap';
      case 'result': return 'trophy';
      case 'drs': return 'tv';
      default: return 'info';
    }
  };

  if (visibleToasts.length === 0) return null;

  return (
    <div className="fixed top-20 right-4 z-50 flex flex-col gap-2">
      {visibleToasts.map((toast) => (
        <div
          key={toast.id}
          className={`px-4 py-3 rounded-xl border-2 shadow-xl animate-slide-in-right ${getToastStyle(toast.type)}`}
        >
          <div className="flex items-center gap-3">
            <span className="text-lg"><Icon name={getIcon(toast.type)} /></span>
            <div>
              <p className="font-black text-sm capitalize">{toast.message || toast.type}</p>
              {toast.player && (
                <p className="text-sm opacity-90">{toast.player}</p>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default ToastNotifications;