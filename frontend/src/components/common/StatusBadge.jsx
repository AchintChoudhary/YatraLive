const VARIANT_CLASSES = {
  LIVE: 'bg-green-50 text-green-700 border-green-200',
  ACTIVE: 'bg-green-50 text-green-700 border-green-200',
  AVAILABLE: 'bg-green-50 text-green-700 border-green-200',
  TRACKING: 'bg-green-50 text-green-700 border-green-200',
  ACKNOWLEDGED: 'bg-green-50 text-green-700 border-green-200',
  ON_ROUTE: 'bg-green-50 text-green-700 border-green-200',
  DELAYED: 'bg-amber-50 text-amber-700 border-amber-200',
  NEARBY_PICKUP: 'bg-amber-50 text-amber-700 border-amber-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  STATIONARY: 'bg-amber-50 text-amber-700 border-amber-200',
  UNAVAILABLE: 'bg-red-50 text-red-700 border-red-200',
  TRACKING_UNAVAILABLE: 'bg-red-50 text-red-700 border-red-200',
  PICKUP_NOT_AVAILABLE: 'bg-amber-50 text-amber-700 border-amber-200',
  ALREADY_PASSED: 'bg-slate-100 text-slate-700 border-slate-200',
  INTERRUPTED: 'bg-red-50 text-red-700 border-red-200',
  DECLINED: 'bg-red-50 text-red-700 border-red-200',
  DEVIATED: 'bg-red-50 text-red-700 border-red-200',
  COMPLETED: 'bg-slate-100 text-slate-700 border-slate-200',
  STOPPED: 'bg-slate-100 text-slate-700 border-slate-200',
  BUS_TRIP_ENDED: 'bg-slate-100 text-slate-700 border-slate-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
  EXPIRED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function StatusBadge({ status, label }) {
  const key = String(status || '').toUpperCase();
  const classes = VARIANT_CLASSES[key] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${classes}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          key === 'LIVE' || key === 'ACTIVE' || key === 'TRACKING' || key === 'ON_ROUTE'
            ? 'bg-green-600'
            : key === 'DELAYED' || key === 'PENDING' || key === 'STATIONARY'
              ? 'bg-amber-500'
              : key === 'UNAVAILABLE' || key === 'INTERRUPTED' || key === 'DEVIATED'
                ? 'bg-red-600'
                : 'bg-slate-400'
        }`}
      />
      {label || key.replace(/_/g, ' ')}
    </span>
  );
}
