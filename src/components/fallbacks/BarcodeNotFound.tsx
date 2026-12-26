'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Camera, Edit3, Search, Sparkles } from 'lucide-react';
import {
  ManualNutritionEntry,
  type ManualNutritionPayload,
} from '@/components/fallbacks/ManualNutritionEntry';

interface BarcodeNotFoundProps {
  barcode: string;
  onProductSubmitted?: (payload: ManualNutritionPayload) => Promise<void> | void;
  onSwitchToLabelScan?: () => void;
}

export function BarcodeNotFound({
  barcode,
  onProductSubmitted,
  onSwitchToLabelScan,
}: BarcodeNotFoundProps) {
  const [showManualForm, setShowManualForm] = useState(false);

  return (
    <section style={styles.card}>
      <div style={styles.eyebrow}>BARCODE UNAVAILABLE IN CURRENT DATABASE</div>
      <h2 style={styles.title}>
        We don&apos;t have barcode <span className="font-mono-tabular">{barcode}</span> yet
      </h2>
      <p style={styles.desc}>
        This product isn&apos;t listed in our current Open Food Facts or IFCT 2017 records yet.
        You can scan its nutrition label, search by name, or submit its details below.
      </p>

      <div style={styles.actionsGrid}>
        {onSwitchToLabelScan ? (
          <button type="button" onClick={onSwitchToLabelScan} style={styles.oliveBtn}>
            <Camera size={15} />
            <span>Scan Nutrition Label</span>
          </button>
        ) : (
          <Link href="/tracker" style={styles.oliveBtn}>
            <Camera size={15} />
            <span>Scan Nutrition Label</span>
          </Link>
        )}

        <Link href={`/scan?q=${encodeURIComponent(barcode)}`} style={styles.outlineBtn}>
          <Search size={15} />
          <span>Search by Product Name</span>
        </Link>

        <button
          type="button"
          onClick={() => setShowManualForm((v) => !v)}
          style={styles.blackBtn}
        >
          <Edit3 size={15} />
          <span>{showManualForm ? 'Hide Manual Entry' : 'Enter & Submit Product'}</span>
        </button>

        <Link href="/scan" style={styles.outlineBtn}>
          <Sparkles size={15} />
          <span>Analyze by Description</span>
        </Link>
      </div>

      {showManualForm && onProductSubmitted && (
        <div style={{ marginTop: 12 }}>
          <ManualNutritionEntry
            initialServing="100 g"
            submitLabel="Submit Product to Database"
            showIngredientsField
            onSubmit={onProductSubmitted}
            onCancel={() => setShowManualForm(false)}
          />
        </div>
      )}
    </section>
  );
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    border: '1px solid #D4D4D0',
    background: '#FFFFFF',
    padding: 24,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    borderRadius: 0,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: '0.06em',
    color: '#8C5A00',
  },
  title: {
    margin: 0,
    fontSize: 22,
    fontWeight: 400,
    color: '#111111',
  },
  desc: {
    margin: 0,
    fontSize: 14,
    lineHeight: 1.5,
    color: '#6E6E6B',
    maxWidth: 640,
  },
  actionsGrid: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  oliveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    background: '#66752A',
    color: '#FFFFFF',
    border: '1px solid #283D16',
    borderRadius: 0,
    padding: '11px 16px',
    fontSize: 13.5,
    fontWeight: 500,
    cursor: 'pointer',
  },
  blackBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    background: '#111111',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 0,
    padding: '11px 16px',
    fontSize: 13.5,
    fontWeight: 500,
    cursor: 'pointer',
  },
  outlineBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    background: '#FFFFFF',
    color: '#111111',
    border: '1px solid #111111',
    borderRadius: 0,
    padding: '11px 16px',
    fontSize: 13.5,
    fontWeight: 500,
    cursor: 'pointer',
  },
};
