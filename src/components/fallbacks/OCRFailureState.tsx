'use client';

import React from 'react';
import { AlertCircle, Camera, Edit3 } from 'lucide-react';
import { AnalysisConfidenceIndicator } from '@/components/fallbacks/AnalysisConfidenceIndicator';

interface OCRFailureStateProps {
  errorMessage?: string | null;
  extractedFields: Array<{ label: string; value: string }>;
  missingFields: string[];
  onRetakeUpload: () => void;
  onEditManually?: () => void;
}

export function OCRFailureState({
  errorMessage,
  extractedFields,
  missingFields,
  onRetakeUpload,
  onEditManually,
}: OCRFailureStateProps) {
  return (
    <div style={styles.box}>
      <div style={styles.topRow}>
        <AnalysisConfidenceIndicator provenance="ocr_extracted" />
      </div>

      {errorMessage && (
        <div style={styles.errRow}>
          <AlertCircle size={15} color="#BA1A1A" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{errorMessage}</span>
        </div>
      )}

      {extractedFields.length > 0 && (
        <div style={styles.section}>
          <div style={styles.sectionTitle}>PRESERVED FROM LABEL</div>
          <div style={styles.fieldRow}>
            {extractedFields.map((f) => (
              <span key={f.label} className="font-mono-tabular" style={styles.goodTag}>
                {f.label}: {f.value}
              </span>
            ))}
          </div>
        </div>
      )}

      {missingFields.length > 0 && (
        <div style={styles.section}>
          <div style={styles.sectionTitle}>MISSING OR UNCERTAIN (NOT INVENTED)</div>
          <div style={styles.fieldRow}>
            {missingFields.map((field) => (
              <span key={field} style={styles.missingTag}>
                {field}
              </span>
            ))}
          </div>
        </div>
      )}

      <div style={styles.actions}>
        <button type="button" onClick={onRetakeUpload} style={styles.blackBtn}>
          <Camera size={14} />
          <span>Retake or Upload Another Image</span>
        </button>
        {onEditManually && (
          <button type="button" onClick={onEditManually} style={styles.outlineBtn}>
            <Edit3 size={14} />
            <span>Edit Fields Manually</span>
          </button>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  box: {
    border: '1px solid #8C5A00',
    background: '#F5F5F3',
    padding: 14,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    borderRadius: 0,
  },
  topRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  errRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    fontSize: 13,
    color: '#111111',
    background: '#FDF2F2',
    border: '1px solid #BA1A1A',
    padding: '8px 10px',
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 10.5,
    fontWeight: 600,
    letterSpacing: '0.06em',
    color: '#6E6E6B',
  },
  fieldRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
  },
  goodTag: {
    fontSize: 12,
    padding: '3px 8px',
    background: '#FFFFFF',
    border: '1px solid #283D16',
    color: '#283D16',
  },
  missingTag: {
    fontSize: 12,
    padding: '3px 8px',
    background: '#FFFFFF',
    border: '1px solid #8C5A00',
    color: '#8C5A00',
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  blackBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#111111',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '9px 14px',
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
  },
  outlineBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: '#FFFFFF',
    color: '#111111',
    border: '1px solid #111111',
    borderRadius: 0,
    padding: '9px 14px',
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
  },
};
