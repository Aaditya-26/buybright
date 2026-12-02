import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import type { PriceHistoryPoint } from '../../services/engagementService';

interface PriceHistoryChartProps {
  points: PriceHistoryPoint[];
  productName: string;
}

export const PriceHistoryChart: React.FC<PriceHistoryChartProps> = ({ points, productName }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart | null>(null);

  useEffect(() => {
    if (!canvasRef.current || points.length === 0) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
      chartInstanceRef.current = null;
    }

    const labels = points.map((p) =>
      new Date(p.created_at).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: '2-digit',
      })
    );
    const values = points.map((p) => Number(p.new_price));

    chartInstanceRef.current = new Chart(canvasRef.current, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: `${productName} Price (INR)`,
            data: values,
            borderColor: '#0d9488',
            backgroundColor: 'rgba(13, 148, 136, 0.12)',
            fill: true,
            tension: 0.25,
            pointRadius: 5,
            pointBackgroundColor: '#0f766e',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `INR ${Number(ctx.parsed.y).toLocaleString('en-IN')}`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: false,
            ticks: {
              callback: (val) => `INR ${Number(val).toLocaleString('en-IN')}`,
            },
          },
        },
      },
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [points, productName]);

  if (points.length === 0) {
    return (
      <div className="text-center text-muted py-4">
        No recorded price updates yet for this product.
      </div>
    );
  }

  return (
    <div style={{ height: '240px', width: '100%' }}>
      <canvas ref={canvasRef} />
    </div>
  );
};
