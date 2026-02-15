"use client";

import { useState } from "react";

interface JsonViewerProps {
  data: unknown;
  label?: string;
  collapsed?: boolean;
  maxHeight?: string;
}

export default function JsonViewer({ data, label, collapsed = false, maxHeight = "300px" }: JsonViewerProps) {
  const [isCollapsed, setIsCollapsed] = useState(collapsed);
  const [copied, setCopied] = useState(false);

  const jsonString = typeof data === "string" ? data : JSON.stringify(data, null, 2);

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group">
      {label && (
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-mono text-slate-500 uppercase tracking-wider">{label}</span>
          <div className="flex gap-2">
            <button
              onClick={handleCopy}
              className="text-xs text-slate-500 hover:text-emerald-400 transition-colors font-mono"
            >
              {copied ? "✓ Copied" : "Copy"}
            </button>
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="text-xs text-slate-500 hover:text-emerald-400 transition-colors font-mono"
            >
              {isCollapsed ? "Expand" : "Collapse"}
            </button>
          </div>
        </div>
      )}
      {!isCollapsed && (
        <pre className="json-viewer" style={{ maxHeight, overflow: "auto" }}>
          {jsonString}
        </pre>
      )}
      {isCollapsed && (
        <div className="json-viewer cursor-pointer opacity-60" onClick={() => setIsCollapsed(false)}>
          {jsonString.slice(0, 80)}...
        </div>
      )}
    </div>
  );
}
