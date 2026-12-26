'use client';

import React from 'react';
import { CheckCircle2, Edit3, FileText, Sparkles } from 'lucide-react';

export type DataProvenance =
  | 'verified_db'
  | 'ocr_extracted'
  | 'ai_estimated'
  | 'user_entered';

interface AnalysisConfidenceIndicatorProps {
  provenance: DataProvenance;
  confidence?: 'high' | 'medium' | 'low';
  sourceLabel?: string;
}

const PROVENANCE_CONFIG: Record<
  DataProvenance,
  { label: string; note: string; bg: string; color: string; border: string }
> = {
  verified_db: {
    label: 'Verified Database',
    note: 'Values sourced from Open Food Facts or IFCT 2017.',
    bg: '#283D16',
    color: '#FFFFFF',
    border: '#283D16',
  },
  ocr_extracted: {
    label: 'OCR Extracted',
    note: 'Read from label photo. Review missing or uncertain fields before saving.',
    bg: '#F5F5F3',
    color: '#111111',
    border: '#111111',
  },
  ai_estimated: {
    label: 'AI Estimated · Not Verified',
    note: 'Approximate nutritional estimate — editable before logging.',
    bg: '#F5F5F3',
    color: '#111111',
    border: '#D4D4D0',
  },
  user_entered: {
    label: 'User Entered',
    note: 'Manually entered or corrected by you.',
    bg: '#FFFFFF',
    color: '#111111',
    border: '#111111',
  },
};

export function AnalysisConfidenceIndicator({
  provenance,
  confidence,
  sourceLabel,
}: AnalysisConfidenceIndicatorProps) {
  const cfg = PROVENANCE_CONFIG[provenance];

  const Icon =
    provenance === 'verified_db'
      ? CheckCircle2
      : provenance === 'ocr_extracted'
        ? FileText
        : provenance === 'user_entered'
          ? Edit3
          : Sparkles;

  return (
    <div style={styles.wrap}>
      <div style={styles.badges}>
        <span
          style={{
            ...styles.badge,
            background: cfg.bg,
            color: cfg.color,
            border: `1px solid ${cfg.border}`,
          }}
        >
          <Icon size={12} />
          <span>{sourceLabel ? `${cfg.label} (${sourceLabel})` : cfg.label}</span>
        </span>

        {confidence && (
          <span
            className="font-mono-tabular"
            style={{
              ...styles.confBadge,
              background:
                confidence === 'high'
                  ? '#283D16'
                  : confidence === 'medium'
                    ? '#8C5A00'
                    : '#E8E8E5',
              color: confidence === 'low' ? '#111111' : '#FFFFFF',
            }}
          >
            {confidence.toUpperCase()} CONFIDENCE
          </span>
        )}
      </div>
      <div style={styles.note}>{cfg.note}</div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  wrap: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  badges: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: '0.03em',
    padding: '3px 8px',
    borderRadius: 0,
  },
  confBadge: {
    fontSize: 10.5,
    fontWeight: 600,
    letterSpacing: '0.04em',
    padding: '3px 8px',
    borderRadius: 0,
  },
  note: {
    fontSize: 11.5,
    color: '#6E6E6B',
  },
};
