const VARIANT_STYLES = {
  // Running / Active (12% alpha green, solid green dot/text)
  LIVE: { badge: 'bg-[#16b674]/12 text-[#16b674]', dot: 'bg-[#16b674]' },
  ACTIVE: { badge: 'bg-[#16b674]/12 text-[#16b674]', dot: 'bg-[#16b674]' },
  AVAILABLE: { badge: 'bg-[#16b674]/12 text-[#16b674]', dot: 'bg-[#16b674]' },
  TRACKING: { badge: 'bg-[#16b674]/12 text-[#16b674]', dot: 'bg-[#16b674]' },
  ACKNOWLEDGED: { badge: 'bg-[#16b674]/12 text-[#16b674]', dot: 'bg-[#16b674]' },
  ON_ROUTE: { badge: 'bg-[#16b674]/12 text-[#16b674]', dot: 'bg-[#16b674]' },
  CONFIRMED: { badge: 'bg-[#16b674]/12 text-[#16b674]', dot: 'bg-[#16b674]' },

  // Building / Pending / In-progress (12% alpha blue, pulsing blue dot)
  BUILDING: { badge: 'bg-[#2B6B8E]/12 text-[#2B6B8E]', dot: 'bg-[#2B6B8E] animate-pulse' },
  PENDING: { badge: 'bg-[#2B6B8E]/12 text-[#2B6B8E]', dot: 'bg-[#2B6B8E] animate-pulse' },
  NEARBY_PICKUP: { badge: 'bg-[#2B6B8E]/12 text-[#2B6B8E]', dot: 'bg-[#2B6B8E] animate-pulse' },
  DELAYED: { badge: 'bg-[#2B6B8E]/12 text-[#2B6B8E]', dot: 'bg-[#2B6B8E] animate-pulse' },
  STATIONARY: { badge: 'bg-[#2B6B8E]/12 text-[#2B6B8E]', dot: 'bg-[#2B6B8E] animate-pulse' },

  // Failed / Unavailable (12% alpha red, red dot)
  FAILED: { badge: 'bg-[#ef4444]/12 text-[#ef4444]', dot: 'bg-[#ef4444]' },
  UNAVAILABLE: { badge: 'bg-[#ef4444]/12 text-[#ef4444]', dot: 'bg-[#ef4444]' },
  TRACKING_UNAVAILABLE: { badge: 'bg-[#ef4444]/12 text-[#ef4444]', dot: 'bg-[#ef4444]' },
  PICKUP_NOT_AVAILABLE: { badge: 'bg-[#ef4444]/12 text-[#ef4444]', dot: 'bg-[#ef4444]' },
  INTERRUPTED: { badge: 'bg-[#ef4444]/12 text-[#ef4444]', dot: 'bg-[#ef4444]' },
  DECLINED: { badge: 'bg-[#ef4444]/12 text-[#ef4444]', dot: 'bg-[#ef4444]' },
  DEVIATED: { badge: 'bg-[#ef4444]/12 text-[#ef4444]', dot: 'bg-[#ef4444]' },

  // Idle / Completed (10% alpha gray, gray dot)
  IDLE: { badge: 'bg-[#666666]/10 text-[#666666]', dot: 'bg-[#666666]' },
  ALREADY_PASSED: { badge: 'bg-[#666666]/10 text-[#666666]', dot: 'bg-[#666666]' },
  COMPLETED: { badge: 'bg-[#666666]/10 text-[#666666]', dot: 'bg-[#666666]' },
  STOPPED: { badge: 'bg-[#666666]/10 text-[#666666]', dot: 'bg-[#666666]' },
  BUS_TRIP_ENDED: { badge: 'bg-[#666666]/10 text-[#666666]', dot: 'bg-[#666666]' },
  CANCELLED: { badge: 'bg-[#666666]/10 text-[#666666]', dot: 'bg-[#666666]' },
  EXPIRED: { badge: 'bg-[#666666]/10 text-[#666666]', dot: 'bg-[#666666]' },
};

export default function StatusBadge({ status, label }) {
  const key = String(status || '').toUpperCase();
  const style = VARIANT_STYLES[key] || {
    badge: 'bg-[#666666]/10 text-[#666666]',
    dot: 'bg-[#666666]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] text-xs font-bold leading-none ${style.badge}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
      {label || key.replace(/_/g, ' ')}
    </span>
  );
}
