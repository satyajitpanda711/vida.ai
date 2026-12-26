'use client';

import React from 'react';
import { Camera, Edit3, MessageSquare } from 'lucide-react';
import type { ClassifiedFailure } from '@/lib/api-error';
import { AnalysisErrorState } from '@/components/fallbacks/AnalysisErrorState';

interface FoodAnalysisFailureProps {
  failure: ClassifiedFailure;
  onRetry: () => void;
  retrying?: boolean;
  onUploadAnotherPhoto: () => void;
  onFocusDescription: () => void;
  onSwitchToManual: () => void;
}

export function FoodAnalysisFailure({
  failure,
  onRetry,
  retrying = false,
  onUploadAnotherPhoto,
  onFocusDescription,
  onSwitchToManual,
}: FoodAnalysisFailureProps) {
  return (
    <div style={styles.wrap}>
      <AnalysisErrorState
        failure={failure}
        onRetry={onRetry}
        retrying={retrying}
        actions={
          <>
            <button type="button" onClick={onUploadAnotherPhoto} style={styles.outlineBtn}>
              <Camera size={14} />
              <span>Try Another Photo</span>
            </button>
            <button type="button" onClick={onFocusDescription} style={styles.outlineBtn}>
              <MessageSquare size={14} />
              <span>Edit Description</span>
            </button>
            <button type="button" onClick={onSwitchToManual} style={styles.oliveBtn}>
              <Edit3 size={14} />
              <span>Enter Nutrition Manually</span>
            </button>
          </>
        }
      />
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  wrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  outlineBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FFFFFF',
    color: '#111111',
    border: '1px solid #111111',
    borderRadius: 0,
    padding: '10px 14px',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
  },
  oliveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#66752A',
    color: '#FFFFFF',
    border: '1px solid #283D16',
    borderRadius: 0,
    padding: '10px 14px',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
  },
};
