'use client';

import React, { useState, useRef } from 'react';
import { UserPlus, X, Check, Building2, User, Camera, Upload, Image as ImageIcon, ExternalLink, Mail, Phone } from 'lucide-react';
import { CustomColumnDef, EntityNode } from '@/lib/types';

interface AddEntityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddEntity: (data: Record<string, any>) => Promise<void>;
  customColumns: CustomColumnDef[];
  allEntities?: EntityNode[];
}

export const AddEntityModal: React.FC<AddEntityModalProps> = ({
  isOpen,
  onClose,
  onAddEntity,
  customColumns,
  allEntities = [],
}) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<'Individual' | 'Organization' | 'Custom'>('Individual');
  const [customType, setCustomType] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [affiliatedOrgId, setAffiliatedOrgId] = useState('');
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
        setAvatarUrl(data.url);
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
      setError(type === 'Organization' ? 'Organization name is required' : 'Full name is required');
      return;
    }

    const finalType = type === 'Custom' ? customType.trim() || 'Entity' : type;

    setIsSubmitting(true);
    setError(null);

    try {
      await onAddEntity({
        name: name.trim(),
        type: finalType,
        avatarUrl: avatarUrl.trim() || undefined,
        affiliatedOrgId: type === 'Individual' && affiliatedOrgId ? affiliatedOrgId : undefined,
        ...props,
      });

      setName('');
      setType('Individual');
      setCustomType('');
      setAvatarUrl('');
      setAffiliatedOrgId('');
      setProps({});
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create entity');
    } finally {
      setIsSubmitting(false);
    }
  };

  const relevantCustomCols = customColumns
    .filter((c) => c.targetTable === 'entities')
    .filter((c) => {
      if (type === 'Individual') {
        return c.appliesTo !== 'organization';
      }
      if (type === 'Organization') {
        if (c.key === 'role' || c.key === 'affiliation') return false;
        return c.appliesTo !== 'individual';
      }
      return true;
    });

  return (
    <dialog className="modal modal-open modal-bottom sm:modal-middle">
      <div className="modal-box bg-base-100 border border-base-300 shadow-2xl p-6 max-w-lg">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-base-200">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg text-primary ${
              type === 'Organization' ? 'bg-secondary/15 text-secondary' : 'bg-primary/15 text-primary'
            }`}>
              {type === 'Organization' ? <Building2 className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-bold text-lg text-base-content">
                {type === 'Organization' ? 'Add Organization' : 'Add Individual'}
              </h3>
              <p className="text-xs text-base-content/60">
                {type === 'Organization' 
                  ? 'Add an institution, non-profit, think tank, or company' 
                  : 'Add a person, researcher, director, or partner'}
              </p>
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

          {/* Classification Type Selector */}
          <div className="form-control">
            <label className="label">
              <span className="label-text font-medium text-xs">Entity Type</span>
            </label>
            <div className="join w-full">
              <button
                type="button"
                onClick={() => {
                  setType('Individual');
                  setProps({});
                }}
                className={`btn btn-sm join-item flex-1 gap-1.5 ${
                  type === 'Individual' ? 'btn-primary' : 'btn-outline'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Individual</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('Organization');
                  setProps({});
                }}
                className={`btn btn-sm join-item flex-1 gap-1.5 ${
                  type === 'Organization' ? 'btn-primary' : 'btn-outline'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Organization</span>
              </button>
              <button
                type="button"
                onClick={() => setType('Custom')}
                className={`btn btn-sm join-item flex-1 ${
                  type === 'Custom' ? 'btn-primary' : 'btn-outline'
                }`}
              >
                Custom Type
              </button>
            </div>
            {type === 'Custom' && (
              <input
                type="text"
                placeholder="e.g. Government Agency, Funder, Lab"
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                className="input input-bordered input-sm w-full mt-2"
                required
              />
            )}
          </div>

          {/* Profile Picture / Logo Upload & Name Row */}
          <div className="flex items-start gap-4">
            {/* Avatar / Logo Upload Preview Box */}
            <div className="flex flex-col items-center gap-1.5">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="image/*"
                className="hidden"
              />
              <div
                onClick={() => fileInputRef.current?.click()}
                className="w-16 h-16 rounded-xl border-2 border-dashed border-base-300 hover:border-primary transition-all flex flex-col items-center justify-center cursor-pointer overflow-hidden bg-white shadow-sm group relative"
                title={type === 'Organization' ? 'Upload Organization Logo' : 'Upload Profile Photo'}
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Preview"
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-neutral/50 group-hover:text-primary transition-colors">
                    {isUploading ? (
                      <span className="loading loading-spinner loading-xs"></span>
                    ) : (
                      <>
                        <Camera className="w-5 h-5 mb-0.5" />
                        <span className="text-[9px] font-medium leading-none">
                          {type === 'Organization' ? 'Logo' : 'Photo'}
                        </span>
                      </>
                    )}
                  </div>
                )}
                {avatarUrl && (
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-[10px]">
                    Change
                  </div>
                )}
              </div>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="text-[10px] text-error hover:underline"
                >
                  Remove
                </button>
              )}
            </div>

            {/* Name Input */}
            <div className="form-control flex-1">
              <label className="label py-1">
                <span className="label-text font-medium text-xs">
                  {type === 'Organization' ? 'Organization / Company Name' : 'Full Name'}
                </span>
              </label>
              <input
                type="text"
                placeholder={type === 'Organization' ? 'e.g. Open Science Foundation' : 'e.g. Dr. Jane Doe'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input input-bordered input-sm w-full font-medium"
                required
                autoFocus
              />
              <div className="flex items-center gap-2 mt-1.5">
                <input
                  type="text"
                  placeholder="Or paste image URL (https://...)"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  className="input input-bordered input-xs w-full text-[11px] opacity-75"
                />
              </div>
            </div>
          </div>

          {/* Individual-Specific Fields */}
          {type === 'Individual' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="form-control">
                  <label className="label py-1">
                    <span className="label-text text-xs">Role / Title</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Executive Director, Researcher"
                    value={props.role || ''}
                    onChange={(e) => handlePropChange('role', e.target.value)}
                    className="input input-bordered input-sm w-full text-xs"
                  />
                </div>

                <div className="form-control">
                  <label className="label py-1 flex items-center justify-between">
                    <span className="label-text text-xs">Affiliated Organization (Knowledge Graph)</span>
                    <span className="text-[10px] text-primary font-medium">Graph Edge</span>
                  </label>
                  <select
                    value={affiliatedOrgId}
                    onChange={(e) => {
                      const selId = e.target.value;
                      setAffiliatedOrgId(selId);
                      const selOrg = allEntities.find((o) => o.id === selId);
                      handlePropChange('affiliation', selOrg ? selOrg.name : '');
                    }}
                    className="select select-bordered select-sm w-full text-xs"
                  >
                    <option value="">-- Select Organization in Graph --</option>
                    {allEntities
                      .filter((e) => e.type === 'Organization')
                      .map((org) => (
                        <option key={org.id} value={org.id}>
                          {org.name} {org.sector ? `(${org.sector})` : ''}
                        </option>
                      ))}
                  </select>
                  {!affiliatedOrgId && (
                    <input
                      type="text"
                      placeholder="Or type custom affiliation name"
                      value={props.affiliation || ''}
                      onChange={(e) => handlePropChange('affiliation', e.target.value)}
                      className="input input-bordered input-xs w-full text-[11px] mt-1.5 opacity-80"
                    />
                  )}
                </div>
              </div>

              {/* Individual Contact & Link Fields */}
              <div className="pt-2 border-t border-base-200/80 space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-base-content/60 flex items-center gap-1.5">
                  <ExternalLink className="w-3 h-3 text-primary" />
                  <span>Contact Details & Social Links</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="form-control">
                    <label className="label py-0.5">
                      <span className="label-text text-[11px]">LinkedIn Profile</span>
                    </label>
                    <input
                      type="url"
                      placeholder="https://linkedin.com/in/..."
                      value={props.linkedin || ''}
                      onChange={(e) => handlePropChange('linkedin', e.target.value)}
                      className="input input-bordered input-xs w-full text-xs"
                    />
                  </div>

                  <div className="form-control">
                    <label className="label py-0.5">
                      <span className="label-text text-[11px]">Email Address</span>
                    </label>
                    <input
                      type="email"
                      placeholder="user@example.com"
                      value={props.email || ''}
                      onChange={(e) => handlePropChange('email', e.target.value)}
                      className="input input-bordered input-xs w-full text-xs"
                    />
                  </div>

                  <div className="form-control">
                    <label className="label py-0.5">
                      <span className="label-text text-[11px]">Phone Number</span>
                    </label>
                    <input
                      type="tel"
                      placeholder="+1 (555) 000-0000"
                      value={props.phone || ''}
                      onChange={(e) => handlePropChange('phone', e.target.value)}
                      className="input input-bordered input-xs w-full text-xs"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Organization-Specific Fields */}
          {type === 'Organization' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text text-xs">Sector / Domain</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Non-profit, Think Tank, University"
                  value={props.sector || ''}
                  onChange={(e) => handlePropChange('sector', e.target.value)}
                  className="input input-bordered input-sm w-full text-xs"
                />
              </div>

              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text text-xs">Website / Location</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. https://openscience.org, Berlin"
                  value={props.website || ''}
                  onChange={(e) => handlePropChange('website', e.target.value)}
                  className="input input-bordered input-sm w-full text-xs"
                />
              </div>
            </div>
          )}

          {/* Additional Dynamic Custom Fields */}
          {relevantCustomCols.filter((c) => !['role', 'affiliation', 'sector', 'website', 'linkedin', 'email', 'phone'].includes(c.key)).length > 0 && (
            <div className="pt-2 border-t border-base-200 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
                Additional Custom Fields
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {relevantCustomCols
                  .filter((c) => !['role', 'affiliation', 'sector', 'website', 'linkedin', 'email', 'phone'].includes(c.key))
                  .map((col) => (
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
              <span>{isSubmitting ? 'Saving...' : type === 'Organization' ? 'Add Organization' : 'Add Individual'}</span>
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
