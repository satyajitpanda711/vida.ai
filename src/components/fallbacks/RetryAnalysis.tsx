'use client';

import React from 'react';
import { Loader2, RotateCcw } from 'lucide-react';

interface RetryAnalysisProps {
  onRetry: () => void;
  retrying?: boolean;
  label?: string;
  preservedHint?: string;
}

export function RetryAnalysis({
  onRetry,
  retrying = false,
  label = 'Retry analysis',
  preservedHint,
}: RetryAnalysisProps) {
  return (
    <div style={styles.wrap}>
      <button
        type="button"
        disabled={retrying}
        onClick={onRetry}
        style={{
          ...styles.btn,
          opacity: retrying ? 0.65 : 1,
          cursor: retrying ? 'not-allowed' : 'pointer',
        }}
      >
        {retrying ? (
          <>
            <Loader2 size={14} className="animate-spin" />
            <span>Retrying...</span>
          </>
        ) : (
          <>
            <RotateCcw size={14} />
            <span>{label}</span>
          </>
        )}
      </button>
      {preservedHint && <span style={styles.hint}>{preservedHint}</span>}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  wrap: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  btn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    background: '#111111',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '10px 16px',
    fontSize: 13,
    fontWeight: 500,
  },
  hint: {
    fontSize: 12,
    color: '#6E6E6B',
  },
};
