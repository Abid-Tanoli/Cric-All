import React from 'react';

export default function WagonWheel({ battingData, innings }) {
  const ballData = innings?.ballByBall || [];

  const zones = {
    'Mid Wicket': 0,
    'Point': 45,
    'Cover': 90,
    'Extra Cover': 135,
    'Mid Off': 180,
    'Mid On': 225,
    'Fine Leg': 270,
    'Square Leg': 315
  };

  const getZone = (shotType, direction) => {
    if (shotType === 'cover drive') return 90;
    if (shotType === 'straight') return 180;
    if (shotType === 'leg glance' || shotType === 'on drive') return 225;
    if (shotType === 'cut' || shotType === 'pull') return 45;
    if (shotType === 'late cut') return 0;
    const hash = (shotType || '').length * 37 + (direction || '').length * 13;
    return hash % 360;
  };

  const balls = ballData.map((ball, idx) => {
    const runs = ball.runs || 0;
    const isBoundary = runs === 4 || runs === 6;
    const angle = getZone(ball.shotType, ball.direction);
    return { ...ball, angle, isBoundary, runs };
  });

  const totalBalls = balls.length || 1;
  const boundaries = balls.filter(b => b.isBoundary).length;
  const dotBalls = balls.filter(b => b.runs === 0 && !b.isWide && !b.isNoBall).length;

  return (
    <div className="bg-card rounded-xl border border-border p-6">
      <h3 className="text-muted-foreground text-sm font-bold mb-4">Wagon Wheel</h3>

      <div className="flex flex-col lg:flex-row items-center gap-8">
        <div className="relative w-64 h-64">
          <svg viewBox="0 0 200 200" className="w-full h-full">
            <circle cx="100" cy="100" r="95" fill="none" stroke="var(--border)" strokeWidth="1" />
            <circle cx="100" cy="100" r="60" fill="none" stroke="var(--border)" strokeWidth="1" />
            <circle cx="100" cy="100" r="30" fill="var(--muted)" stroke="var(--border)" strokeWidth="1" />

            {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => {
              const rad = (angle - 90) * (Math.PI / 180);
              const x1 = 100 + 30 * Math.cos(rad);
              const y1 = 100 + 30 * Math.sin(rad);
              const x2 = 100 + 95 * Math.cos(rad);
              const y2 = 100 + 95 * Math.sin(rad);
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--border)" strokeWidth="1" />;
            })}

            {balls.map((ball, i) => {
              const rad = (ball.angle - 90) * (Math.PI / 180);
              const dist = ball.isBoundary ? 85 : 50 + (ball.angle % 20);
              const x = 100 + dist * Math.cos(rad);
              const y = 100 + dist * Math.sin(rad);
              return (
                <circle
                  key={i}
                  cx={x}
                  cy={y}
                  r={ball.isBoundary ? 4 : 2}
                  fill={ball.runs === 6 ? 'var(--ball-six)' : ball.runs === 4 ? 'var(--ball-four)' : 'var(--muted-foreground)'}
                  opacity={0.8}
                />
              );
            })}

            <text x="100" y="105" textAnchor="middle" fill="var(--foreground)" fontSize="14" fontWeight="bold">Batter</text>
          </svg>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-background p-3 rounded">
              <div className="text-sm text-muted-foreground">Total Balls</div>
              <div className="text-xl font-rajdhani font-bold text-foreground">{totalBalls}</div>
            </div>
            <div className="bg-background p-3 rounded">
              <div className="text-sm text-muted-foreground">Boundaries</div>
              <div className="text-xl font-rajdhani font-bold text-link">{boundaries}</div>
            </div>
            <div className="bg-background p-3 rounded">
              <div className="text-sm text-muted-foreground">Dot Balls</div>
              <div className="text-xl font-rajdhani font-bold text-foreground">{dotBalls}</div>
            </div>
            <div className="bg-background p-3 rounded">
              <div className="text-sm text-muted-foreground">Boundary %</div>
              <div className="text-xl font-rajdhani font-bold text-success">
                {((boundaries / totalBalls) * 100).toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="flex gap-2 text-sm">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-primary"></span> 6s</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-link"></span> 4s</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-muted-foreground"></span> Other</span>
          </div>
        </div>
      </div>
    </div>
  );
}