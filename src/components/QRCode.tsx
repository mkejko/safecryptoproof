"use client";

import { useEffect, useRef } from "react";

interface QRCodeProps {
  value: string;
  size?: number;
}

export default function QRCodeDisplay({ value, size = 200 }: QRCodeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // Dynamic import of qrcode to avoid SSR issues
    import("qrcode").then((QRCode) => {
      if (canvasRef.current) {
        QRCode.toCanvas(canvasRef.current, value, {
          width: size,
          margin: 2,
          color: {
            dark: "#e2e8f0",
            light: "#0c1222",
          },
        });
      }
    });
  }, [value, size]);

  return (
    <div className="inline-block p-4 rounded-xl bg-slate-925 border border-slate-800">
      <canvas ref={canvasRef} />
      <div className="mt-2 text-center">
        <code className="text-[10px] text-slate-500 font-mono break-all">{value}</code>
      </div>
    </div>
  );
}
