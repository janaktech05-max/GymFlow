import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Download,
  User as UserIcon,
} from 'lucide-react';
import { getInitials } from '../lib/utils';

export function Avatar({
  src,
  name,
  size = 'md',
}: {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const [failed, setFailed] = useState(false);
  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'md'
      ? 'w-10 h-10 text-sm'
      : size === 'lg'
      ? 'w-14 h-14 text-base'
      : 'w-20 h-20 text-xl';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name || 'Profile portrait'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-lg object-cover border border-[#242830] bg-[#181B20] shrink-0`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${sizeClass} rounded-lg border border-[#2A303B] bg-[#181B20] text-[#4ADE80] font-display font-semibold flex items-center justify-center shrink-0 select-none`}
    >
      {name ? getInitials(name) : <UserIcon className="w-4 h-4" />}
    </div>
  );
}

export function StatusIndicator({
  status,
}: {
  status: string;
}) {
  const normalized = (status || '').toLowerCase();
  let tone = 'text-zinc-300 border-zinc-700/70 bg-zinc-800/40';
  let Icon = Clock;

  if (['active', 'paid', 'completed', 'checked_in'].includes(normalized)) {
    tone = 'text-[#4ADE80] border-[#22C55E]/30 bg-[#22C55E]/10';
    Icon = CheckCircle2;
  } else if (['pending', 'partial', 'scheduled', 'checked_out'].includes(normalized)) {
    tone = 'text-amber-300 border-amber-500/30 bg-amber-500/10';
    Icon = Clock;
  } else if (['expired', 'refunded', 'cancelled', 'inactive'].includes(normalized)) {
    tone = 'text-red-300 border-red-500/30 bg-red-500/10';
    Icon = normalized === 'expired' ? AlertTriangle : XCircle;
  }

  const label = normalized.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded border whitespace-nowrap shrink-0 ${tone}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export function KpiCard({
  label,
  value,
  subtext,
  accent = false,
  onClick,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  accent?: boolean;
  onClick?: () => void;
}) {
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`text-left bg-[#121418] border border-[#242830] rounded-xl p-5 transition-colors ${
        onClick ? 'hover:border-[#353B47] cursor-pointer' : ''
      }`}
    >
      <p className="text-xs font-medium text-zinc-400 truncate">{label}</p>
      <p
        className={`mt-2 text-2xl font-display font-bold tabular-nums tracking-tight ${
          accent ? 'text-[#4ADE80]' : 'text-white'
        }`}
      >
        {value}
      </p>
      {subtext && <p className="mt-1.5 text-xs text-zinc-500 truncate">{subtext}</p>}
    </Wrapper>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-[#121418] border border-[#242830] rounded-xl py-14 px-6 text-center flex flex-col items-center justify-center">
      <div className="w-11 h-11 rounded-lg bg-[#181B20] border border-[#242830] flex items-center justify-center text-zinc-400 mb-4">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="text-base font-display font-semibold text-white">{title}</h3>
      <p className="mt-1.5 text-sm text-zinc-400 max-w-md">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 text-sm font-medium bg-[#22C55E] text-[#050708] rounded-lg hover:bg-[#16A34A] transition-colors whitespace-nowrap shrink-0"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function QrCodeCard({
  payload,
  filename,
  label,
  size = 176,
}: {
  payload: string;
  filename: string;
  label?: string;
  size?: number;
}) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(payload, {
      width: size * 2,
      margin: 2,
      color: { dark: '#090A0C', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch((err) => console.error('QR generation error:', err));
    return () => {
      active = false;
    };
  }, [payload, size]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${filename}.png`;
    link.click();
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="p-3 bg-white rounded-lg border border-[#242830]">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={label || 'Membership QR Code'}
            style={{ width: size, height: size }}
            className="block"
          />
        ) : (
          <div style={{ width: size, height: size }} className="bg-zinc-200 animate-pulse rounded" />
        )}
      </div>
      {label && <p className="text-xs font-mono text-zinc-400">{label}</p>}
      <button
        type="button"
        onClick={handleDownload}
        disabled={!dataUrl}
        className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-[#181B20] border border-[#2A303B] text-zinc-200 rounded-lg hover:border-[#22C55E]/60 hover:text-white transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        Download QR Pass
      </button>
    </div>
  );
}
