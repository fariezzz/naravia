'use client';

import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';

export interface AutoResizeTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onSubmit'> {
  // Tinggi maksimal (px) sebelum scroll internal (bawaan 160)
  maxHeight?: number;
  // Enter tanpa Shift memanggil onEnterSubmit
  submitOnEnter?: boolean;
  onEnterSubmit?: () => void;
  // Tetap word-wrap namun melarang newline (cocok untuk judul/tag)
  singleParagraph?: boolean;
}

// Textarea auto-tinggi yang memanjang vertikal saat teks melewati lebar kotak
const AutoResizeTextarea = forwardRef<HTMLTextAreaElement, AutoResizeTextareaProps>(function AutoResizeTextarea(
  {
    maxHeight = 160,
    submitOnEnter = false,
    onEnterSubmit,
    singleParagraph = false,
    rows = 1,
    value,
    defaultValue,
    className = '',
    style,
    onChange,
    onKeyDown,
    ...rest
  },
  forwardedRef
) {
  const innerRef = useRef<HTMLTextAreaElement | null>(null);
  useImperativeHandle(forwardedRef, () => innerRef.current as HTMLTextAreaElement, []);

  const syncHeight = useCallback(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(el.scrollHeight, maxHeight);
    if (nextHeight > 0) {
      el.style.height = `${nextHeight}px`;
    }
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [maxHeight]);

  useEffect(() => {
    syncHeight();
  }, [value, defaultValue, syncHeight]);

  useEffect(() => {
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncHeight());
    ro.observe(el);
    return () => ro.disconnect();
  }, [syncHeight]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (singleParagraph && /[\r\n]/.test(e.target.value)) {
      e.target.value = e.target.value.replace(/[\r\n]+/g, ' ');
    }
    onChange?.(e);
    syncHeight();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      if (submitOnEnter && !e.shiftKey) {
        const isMobileTouch =
          typeof window !== 'undefined' &&
          (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);
        if (!isMobileTouch) {
          e.preventDefault();
          onEnterSubmit?.();
          onKeyDown?.(e);
          return;
        }
      } else if (singleParagraph) {
        e.preventDefault();
        if (onEnterSubmit) {
          onEnterSubmit();
        } else {
          // Izinkan Enter men-submit form induk seperti input satu baris
          const form = e.currentTarget.form;
          if (form) form.requestSubmit();
        }
        onKeyDown?.(e);
        return;
      }
    }
    onKeyDown?.(e);
  };

  return (
    <textarea
      ref={innerRef}
      rows={rows}
      value={value}
      defaultValue={defaultValue}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      style={style}
      className={`resize-none break-words [overflow-wrap:anywhere] ${className}`}
      {...rest}
    />
  );
});

export default AutoResizeTextarea;
