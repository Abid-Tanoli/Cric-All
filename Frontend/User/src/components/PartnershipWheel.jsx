import React from 'react';

// Each stand's share of the innings as a ring. Everything is drawn with theme
// variables (slices --chart-n, centre text --foreground / --muted-foreground),
// so the ring and its total read on the card in light and dark mode alike.
const colors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];

const PartnershipWheel = ({ partnerships = [], totalScore = 0 }) => {
  const segments = partnerships.map((p, idx) => {
    const percentage = totalScore > 0 ? (p.runs / totalScore) * 100 : 0;
    const prevPercentage = partnerships.slice(0, idx).reduce((sum, prev) => sum + (totalScore > 0 ? (prev.runs / totalScore) * 100 : 0), 0);

    return {
      ...p,
      percentage,
      prevPercentage,
      color: colors[idx % colors.length]
    };
  });

  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const center = 100;

  return (
    <div className="bg-card rounded-xl p-6 border border-border">
      <h3 className="text-link text-sm font-bold mb-4">Partnership Distribution</h3>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
        <div className="relative w-full max-w-[12rem] mx-auto sm:mx-0 sm:w-48 sm:h-48 shrink-0 aspect-square">
          <svg viewBox="0 0 200 200" className="w-full h-full">
            <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--muted)" strokeWidth="30" />

            {segments.map((seg, idx) => {
              if (seg.percentage < 1) return null;
              const dashArray = (seg.percentage / 100) * circumference;
              const dashOffset = (seg.prevPercentage / 100) * circumference;

              return (
                <circle
                  key={idx}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="30"
                  strokeDasharray={`${dashArray} ${circumference}`}
                  strokeDashoffset={-dashOffset}
                />
              );
            })}

            {/* The ring is 192px wide at most (0.96 of the viewBox), so 15 units is 14px on screen. */}
            <text x={center} y={center - 10} textAnchor="middle" fill="var(--muted-foreground)" fontSize="15">Total</text>
            <text x={center} y={center + 20} textAnchor="middle" fill="var(--foreground)" fontSize="28" fontWeight="700" className="font-display tabular-nums">{totalScore}</text>
          </svg>
        </div>

        <div className="flex-1 space-y-2 max-h-48 overflow-y-auto min-w-0 w-full">
          {segments.map((seg, idx) => (
            <div key={idx} className="flex items-center gap-2 text-sm">
              <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
              <span className="text-muted-foreground">Wkt {seg.wicketNumber}:</span>
              <span className="text-foreground font-medium tabular-nums">{seg.runs} runs</span>
              <span className="text-muted-foreground tabular-nums">({seg.percentage.toFixed(1)}%)</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PartnershipWheel;
