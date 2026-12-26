'use client';

import React from 'react';
import { AlertTriangle, WifiOff, Clock, ShieldAlert } from 'lucide-react';
import type { ClassifiedFailure } from '@/lib/api-error';
import { RetryAnalysis } from '@/components/fallbacks/RetryAnalysis';

interface AnalysisErrorStateProps {
  failure: ClassifiedFailure;
  onRetry?: () => void;
  retrying?: boolean;
  actions?: React.ReactNode;
}

export function AnalysisErrorState({
  failure,
  onRetry,
  retrying = false,
  actions,
}: AnalysisErrorStateProps) {
  const Icon =
    failure.kind === 'network'
      ? WifiOff
      : failure.kind === 'timeout'
        ? Clock
        : failure.kind === 'rate_limit'
          ? ShieldAlert
          : AlertTriangle;

  return (
    <div role="alert" style={styles.box}>
      <div style={styles.header}>
        <Icon size={16} color="#BA1A1A" style={{ flexShrink: 0, marginTop: 2 }} />
        <div style={{ flex: 1 }}>
          <div style={styles.title}>{failure.title}</div>
          <p style={styles.msg}>{failure.message}</p>
        </div>
      </div>

      {(failure.retryable && onRetry) || actions ? (
        <div style={styles.footer}>
          {failure.retryable && onRetry && (
            <RetryAnalysis
              onRetry={onRetry}
              retrying={retrying}
              preservedHint="Your inputs are preserved."
            />
          )}
          {actions}
        </div>
      ) : null}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  box: {
    border: '1px solid #BA1A1A',
    background: '#FDF2F2',
    padding: 16,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    borderRadius: 0,
  },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
  },
  title: {
    fontSize: 14,
    fontWeight: 600,
    color: '#111111',
  },
  msg: {
    margin: '4px 0 0',
    fontSize: 13,
    lineHeight: 1.45,
    color: '#6E6E6B',
  },
  footer: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
};
