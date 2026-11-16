'use client';

import React, { useState, useRef } from 'react';
import { Landmark, X, Check, Camera, Upload } from 'lucide-react';
import { CustomColumnDef } from '@/lib/types';

interface AddCoalitionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCoalition: (data: Record<string, any>) => Promise<void>;
  customColumns: CustomColumnDef[];
}

export const AddCoalitionModal: React.FC<AddCoalitionModalProps> = ({
  isOpen,
  onClose,
  onAddCoalition,
  customColumns,
}) => {
  const [name, setName] = useState('');
  const [relationshipFlag, setRelationshipFlag] = useState('Managed by Us');
  const [customFlag, setCustomFlag] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [props, setProps] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handlePropChange = (key: string, val: any) => {
    setProps((prev) => ({ ...prev, [key]: val }));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.ok && data.url) {
        setLogoUrl(data.url);
      } else {
        setError(data.error || 'Failed to upload image');
      }
    } catch (err: any) {
      setError(err?.message || 'Error uploading file');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Coalition name is required');
      return;
    }

    const finalFlag = relationshipFlag === 'Custom' ? customFlag.trim() || 'Partner' : relationshipFlag;

    setIsSubmitting(true);
    setError(null);

    try {
      await onAddCoalition({
        name: name.trim(),
        relationshipFlag: finalFlag,
        logoUrl: logoUrl.trim() || undefined,
        ...props,
      });

      setName('');
      setRelationshipFlag('Managed by Us');
      setCustomFlag('');
      setLogoUrl('');
      setProps({});
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create coalition');
    } finally {
      setIsSubmitting(false);
    }
  };

  const coalCustomCols = customColumns.filter((c) => c.targetTable === 'coalitions');

  return (
    <dialog className="modal modal-open modal-bottom sm:modal-middle">
      <div className="modal-box bg-base-100 border border-base-300 shadow-2xl p-6 max-w-lg">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-base-200">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-base-200 text-primary">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-base-content">Add New Coalition</h3>
              <p className="text-xs text-base-content/60">Create an alliance, consortium, or working group</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="btn btn-sm btn-ghost btn-circle"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          {error && (
            <div className="alert alert-error text-xs py-2">
              <span>{error}</span>
            </div>
          )}

          {/* Logo Upload & Name Row */}
          <div className="flex items-start gap-4">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept="image/*"
              className="hidden"
            />
            <div className="flex flex-col items-center gap-1.5">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="w-16 h-16 rounded-xl border-2 border-dashed border-base-300 hover:border-primary transition-all flex flex-col items-center justify-center cursor-pointer overflow-hidden bg-white shadow-sm group relative"
                title="Upload Coalition Logo / Emblem"
              >
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt="Logo preview"
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-neutral/50 group-hover:text-primary transition-colors">
                    {isUploading ? (
                      <span className="loading loading-spinner loading-xs"></span>
                    ) : (
                      <>
                        <Camera className="w-5 h-5 mb-0.5" />
                        <span className="text-[9px] font-medium leading-none">Logo</span>
                      </>
                    )}
                  </div>
                )}
                {logoUrl && (
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-[10px]">
                    Change
                  </div>
                )}
              </div>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl('')}
                  className="text-[10px] text-error hover:underline"
                >
                  Remove
                </button>
              )}
            </div>

            {/* Name Input */}
            <div className="form-control flex-1">
              <label className="label py-1">
                <span className="label-text font-medium text-xs">Coalition Name</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Open Science Alliance"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input input-bordered input-sm w-full font-medium"
                required
                autoFocus
              />
              <div className="flex items-center gap-2 mt-1.5">
                <input
                  type="text"
                  placeholder="Or paste emblem URL (https://...)"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  className="input input-bordered input-xs w-full text-[11px] opacity-75"
                />
              </div>
            </div>
          </div>

          {/* Governance / Relationship Flag */}
          <div className="form-control">
            <label className="label py-1">
              <span className="label-text font-medium text-xs">Governance / Relationship Flag</span>
            </label>
            <select
              value={relationshipFlag}
              onChange={(e) => setRelationshipFlag(e.target.value)}
              className="select select-bordered select-sm w-full text-xs"
            >
              <option value="Managed by Us">Managed by Us (Our Coalition)</option>
              <option value="Partner Coalition">Partner Coalition</option>
              <option value="Observer">Observer</option>
              <option value="Affiliated Alliance">Affiliated Alliance</option>
              <option value="Custom">Custom Flag...</option>
            </select>

            {relationshipFlag === 'Custom' && (
              <input
                type="text"
                placeholder="Enter custom flag name"
                value={customFlag}
                onChange={(e) => setCustomFlag(e.target.value)}
                className="input input-bordered input-sm w-full mt-2 text-xs"
                required
              />
            )}
          </div>

          {/* Dynamic Custom Columns */}
          {coalCustomCols.length > 0 && (
            <div className="pt-2 border-t border-base-200 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
                Custom Properties
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {coalCustomCols.map((col) => (
                  <div key={col.id} className="form-control">
                    <label className="label py-1">
                      <span className="label-text text-xs">{col.name}</span>
                    </label>
                    {col.type === 'dropdown' ? (
                      <select
                        value={props[col.key] || ''}
                        onChange={(e) => handlePropChange(col.key, e.target.value)}
                        className="select select-bordered select-sm w-full text-xs"
                      >
                        <option value="">-- Select {col.name} --</option>
                        {col.options?.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={col.type === 'number' ? 'number' : col.type === 'date' ? 'date' : 'text'}
                        value={props[col.key] || ''}
                        onChange={(e) => handlePropChange(col.key, e.target.value)}
                        placeholder={`Enter ${col.name}`}
                        className="input input-bordered input-sm w-full text-xs"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Modal Actions */}
          <div className="modal-action border-t border-base-200 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="btn btn-sm btn-ghost"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn btn-sm btn-primary gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{isSubmitting ? 'Saving...' : 'Add Coalition'}</span>
            </button>
          </div>
        </form>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button onClick={onClose}>close</button>
      </form>
    </dialog>
  );
};
