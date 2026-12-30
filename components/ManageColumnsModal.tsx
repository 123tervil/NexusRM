'use client';

import React, { useState, useEffect } from 'react';
import { Columns, X, Check, Trash2, Edit2, Plus, Building2, User, Landmark, Sparkles } from 'lucide-react';
import { ColumnType, CustomColumnDef } from '@/lib/types';

export type ColumnCategory = 'organizations' | 'individuals' | 'coalitions';

interface ManageColumnsModalProps {
  isOpen: boolean;
  onClose: () => void;
  customColumns: CustomColumnDef[];
  activeTable?: 'entities' | 'coalitions' | 'organizations' | 'individuals';
  activeCategory?: ColumnCategory;
  onAddColumn: (col: Omit<CustomColumnDef, 'id'>) => Promise<void>;
  onUpdateColumn: (id: string, updates: Partial<CustomColumnDef>) => Promise<void>;
  onDeleteColumn: (id: string) => Promise<void>;
  initialEditColId?: string | null;
}

export const ManageColumnsModal: React.FC<ManageColumnsModalProps> = ({
  isOpen,
  onClose,
  customColumns,
  activeTable,
  activeCategory = 'organizations',
  onAddColumn,
  onUpdateColumn,
  onDeleteColumn,
  initialEditColId = null,
}) => {
  // Determine initial category from activeCategory or activeTable
  const getInitialCategory = (): ColumnCategory => {
    if (activeCategory) return activeCategory;
    if (activeTable === 'coalitions') return 'coalitions';
    if (activeTable === 'individuals') return 'individuals';
    return 'organizations';
  };

  const [selectedCategory, setSelectedCategory] = useState<ColumnCategory>(getInitialCategory());

  // New Column State
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newType, setNewType] = useState<ColumnType>('text');
  const [newAppliesTo, setNewAppliesTo] = useState<'all' | 'individual' | 'organization'>('organization');
  const [newRawOptions, setNewRawOptions] = useState('');
  const [isSubmittingNew, setIsSubmittingNew] = useState(false);

  // Editing existing column state
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editColName, setEditColName] = useState('');
  const [editColType, setEditColType] = useState<ColumnType>('text');
  const [editColAppliesTo, setEditColAppliesTo] = useState<'all' | 'individual' | 'organization'>('organization');
  const [editColRawOptions, setEditColRawOptions] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (initialEditColId) {
        const target = customColumns.find((c) => c.id === initialEditColId);
        if (target) {
          if (target.targetTable === 'coalitions') {
            setSelectedCategory('coalitions');
          } else if (target.appliesTo === 'individual') {
            setSelectedCategory('individuals');
          } else {
            setSelectedCategory('organizations');
          }
          setEditingColId(target.id);
          setEditColName(target.name);
          setEditColType(target.type);
          setEditColAppliesTo(target.appliesTo || 'organization');
          setEditColRawOptions(target.options?.join(', ') || '');
          setIsAddingNew(false);
          return;
        }
      }

      if (activeCategory) {
        setSelectedCategory(activeCategory);
      } else if (activeTable === 'coalitions') {
        setSelectedCategory('coalitions');
      } else if (activeTable === 'individuals') {
        setSelectedCategory('individuals');
      } else {
        setSelectedCategory('organizations');
      }
    }
  }, [isOpen, initialEditColId, activeCategory, activeTable, customColumns]);

  // Adjust defaults when category changes
  useEffect(() => {
    if (selectedCategory === 'organizations') {
      setNewAppliesTo('organization');
    } else if (selectedCategory === 'individuals') {
      setNewAppliesTo('individual');
    } else {
      setNewAppliesTo('all');
    }
  }, [selectedCategory]);

  if (!isOpen) return null;

  // Filter columns based on selected category
  const orgColumns = customColumns.filter(
    (c) => c.targetTable === 'entities' && (c.appliesTo === 'organization' || c.appliesTo === 'all' || !c.appliesTo)
  );
  const indColumns = customColumns.filter(
    (c) => c.targetTable === 'entities' && (c.appliesTo === 'individual' || c.appliesTo === 'all' || !c.appliesTo)
  );
  const coalColumns = customColumns.filter((c) => c.targetTable === 'coalitions');

  const currentColumns =
    selectedCategory === 'organizations'
      ? orgColumns
      : selectedCategory === 'individuals'
      ? indColumns
      : coalColumns;

  const slugify = (text: string) => {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
  };

  const handleNewNameChange = (val: string) => {
    setNewName(val);
    if (!newKey || newKey === slugify(newName)) {
      setNewKey(slugify(val));
    }
  };

  const handleCreateColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setError('Column label is required');
      return;
    }
    const finalKey = (newKey.trim() || slugify(newName)).replace(/[^a-zA-Z0-9_]/g, '_');
    if (!finalKey) {
      setError('Valid property key is required');
      return;
    }

    setIsSubmittingNew(true);
    setError(null);

    try {
      const options =
        newType === 'dropdown'
          ? newRawOptions
              .split(',')
              .map((o) => o.trim())
              .filter(Boolean)
          : undefined;

      const targetTable = selectedCategory === 'coalitions' ? 'coalitions' : 'entities';
      const appliesTo =
        selectedCategory === 'coalitions'
          ? 'all'
          : newAppliesTo;

      await onAddColumn({
        targetTable,
        key: finalKey,
        name: newName.trim(),
        type: newType,
        appliesTo,
        options,
      });

      setNewName('');
      setNewKey('');
      setNewType('text');
      setNewRawOptions('');
      setIsAddingNew(false);
    } catch (err: any) {
      setError(err?.message || 'Failed to create column');
    } finally {
      setIsSubmittingNew(false);
    }
  };

  const startEditingColumn = (col: CustomColumnDef) => {
    setEditingColId(col.id);
    setEditColName(col.name);
    setEditColType(col.type);
    setEditColAppliesTo(col.appliesTo || (selectedCategory === 'individuals' ? 'individual' : 'organization'));
    setEditColRawOptions(col.options?.join(', ') || '');
  };

  const handleSaveColumnEdit = async (colId: string) => {
    if (!editColName.trim()) return;
    setIsSavingEdit(true);
    try {
      const options =
        editColType === 'dropdown'
          ? editColRawOptions
              .split(',')
              .map((o) => o.trim())
              .filter(Boolean)
          : undefined;

      await onUpdateColumn(colId, {
        name: editColName.trim(),
        type: editColType,
        appliesTo: selectedCategory === 'coalitions' ? 'all' : editColAppliesTo,
        options,
      });

      setEditingColId(null);
    } catch (err: any) {
      setError(err?.message || 'Failed to update column');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const getCategoryLabel = (cat: ColumnCategory) => {
    if (cat === 'organizations') return 'Organizations';
    if (cat === 'individuals') return 'Individuals';
    return 'Coalitions';
  };

  return (
    <dialog className="modal modal-open modal-bottom sm:modal-middle">
      <div className="modal-box bg-base-100 border border-base-300 shadow-2xl p-6 max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-base-200">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-base-200 text-primary">
              <Columns className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-base-content">
                Manage {getCategoryLabel(selectedCategory)} Columns
              </h3>
              <p className="text-xs text-base-content/60">
                Rename, configure, add, and delete dynamic columns for {getCategoryLabel(selectedCategory).toLowerCase()}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn btn-sm btn-ghost btn-circle">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="alert alert-error text-xs py-2 my-2">
            <span>{error}</span>
          </div>
        )}

        {/* 3 Dedicated Category Tabs */}
        <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="join">
            <button
              onClick={() => {
                setSelectedCategory('organizations');
                setEditingColId(null);
                setIsAddingNew(false);
              }}
              className={`btn btn-sm join-item gap-1.5 ${
                selectedCategory === 'organizations' ? 'btn-primary' : 'btn-outline'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Organizations ({orgColumns.length})</span>
            </button>
            <button
              onClick={() => {
                setSelectedCategory('individuals');
                setEditingColId(null);
                setIsAddingNew(false);
              }}
              className={`btn btn-sm join-item gap-1.5 ${
                selectedCategory === 'individuals' ? 'btn-primary' : 'btn-outline'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Individuals ({indColumns.length})</span>
            </button>
            <button
              onClick={() => {
                setSelectedCategory('coalitions');
                setEditingColId(null);
                setIsAddingNew(false);
              }}
              className={`btn btn-sm join-item gap-1.5 ${
                selectedCategory === 'coalitions' ? 'btn-primary' : 'btn-outline'
              }`}
            >
              <Landmark className="w-3.5 h-3.5" />
              <span>Coalitions ({coalColumns.length})</span>
            </button>
          </div>

          {!isAddingNew && (
            <button
              onClick={() => setIsAddingNew(true)}
              className="btn btn-sm btn-primary gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>
                {selectedCategory === 'organizations'
                  ? 'New Org Column'
                  : selectedCategory === 'individuals'
                  ? 'New Individual Column'
                  : 'New Coalition Column'}
              </span>
            </button>
          )}
        </div>

        {/* New Column Form */}
        {isAddingNew && (
          <form
            onSubmit={handleCreateColumn}
            className="my-3 p-4 rounded-xl bg-base-200/60 border border-base-300 space-y-3 animate-in fade-in duration-150"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                {selectedCategory === 'organizations' && <Building2 className="w-3.5 h-3.5" />}
                {selectedCategory === 'individuals' && <User className="w-3.5 h-3.5" />}
                {selectedCategory === 'coalitions' && <Landmark className="w-3.5 h-3.5" />}
                Add New Column to {getCategoryLabel(selectedCategory)}
              </span>
              <button
                type="button"
                onClick={() => setIsAddingNew(false)}
                className="btn btn-ghost btn-xs btn-circle"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text text-xs">Column Header Name</span>
                </label>
                <input
                  type="text"
                  placeholder={
                    selectedCategory === 'organizations'
                      ? 'e.g. Funding Tier, HQ, ARR'
                      : selectedCategory === 'individuals'
                      ? 'e.g. LinkedIn, Bio, Phone'
                      : 'e.g. Governance Model, Tier'
                  }
                  value={newName}
                  onChange={(e) => handleNewNameChange(e.target.value)}
                  className="input input-bordered input-sm text-xs"
                  required
                  autoFocus
                />
              </div>

              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text text-xs">Property Key</span>
                  <span className="label-text-alt font-mono text-[10px] opacity-60">Database key</span>
                </label>
                <input
                  type="text"
                  placeholder={
                    selectedCategory === 'organizations'
                      ? 'e.g. fundingTier'
                      : selectedCategory === 'individuals'
                      ? 'e.g. linkedIn'
                      : 'e.g. governance'
                  }
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  className="input input-bordered input-sm font-mono text-xs"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text text-xs">Field Type</span>
                </label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as ColumnType)}
                  className="select select-bordered select-sm text-xs"
                >
                  <option value="text">Text (Open String)</option>
                  <option value="entity-ref">Organization Reference (Graph Linked)</option>
                  <option value="link">Web Link / Profile URL (e.g. LinkedIn)</option>
                  <option value="email">Email Address</option>
                  <option value="phone">Phone Number</option>
                  <option value="number">Number</option>
                  <option value="date">Date (YYYY-MM-DD)</option>
                  <option value="dropdown">Dropdown (Custom Choices)</option>
                  <option value="identity">Identity / Name (Avatar + Text)</option>
                  <option value="badge">Badge / Pill Status</option>
                  <option value="memberships">Coalition Memberships</option>
                  <option value="relationships">Network Relationships</option>
                  <option value="roster">Roster Preview</option>
                  <option value="breakdown">Breakdown Counter</option>
                </select>
              </div>

              {selectedCategory !== 'coalitions' && (
                <div className="form-control">
                  <label className="label py-1">
                    <span className="label-text text-xs">Scope</span>
                  </label>
                  <select
                    value={newAppliesTo}
                    onChange={(e) => setNewAppliesTo(e.target.value as any)}
                    className="select select-bordered select-sm text-xs"
                  >
                    {selectedCategory === 'organizations' ? (
                      <>
                        <option value="organization">Organizations Only</option>
                        <option value="all">All Entities (Both Orgs & Individuals)</option>
                      </>
                    ) : (
                      <>
                        <option value="individual">Individuals Only</option>
                        <option value="all">All Entities (Both Orgs & Individuals)</option>
                      </>
                    )}
                  </select>
                </div>
              )}
            </div>

            {newType === 'dropdown' && (
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text text-xs">Dropdown Choices (comma-separated)</span>
                </label>
                <input
                  type="text"
                  placeholder="Tier 1, Tier 2, Tier 3"
                  value={newRawOptions}
                  onChange={(e) => setNewRawOptions(e.target.value)}
                  className="input input-bordered input-sm text-xs"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddingNew(false)}
                className="btn btn-xs btn-ghost"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingNew}
                className="btn btn-xs btn-primary gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isSubmittingNew ? 'Creating...' : 'Create Column'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Unified Columns List */}
        <div className="flex-1 overflow-y-auto space-y-3 pt-3 pr-1">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-base-content/60 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              <span>{getCategoryLabel(selectedCategory)} Columns ({currentColumns.length})</span>
            </span>
            <span className="text-[10px] text-primary font-medium">
              100% Schema-Driven • Renamable & Deletable
            </span>
          </div>

          {currentColumns.length === 0 ? (
            <div className="text-center py-8 text-base-content/50 space-y-2 bg-base-200/30 rounded-xl border border-dashed border-base-300">
              <p className="text-xs italic">
                No columns configured for {getCategoryLabel(selectedCategory)}.
              </p>
              <button
                onClick={() => setIsAddingNew(true)}
                className="btn btn-xs btn-outline btn-primary gap-1"
              >
                <Plus className="w-3 h-3" />
                <span>Add first {getCategoryLabel(selectedCategory).slice(0, -1)} column</span>
              </button>
            </div>
          ) : (
              currentColumns.map((col) => {
                const isEditing = editingColId === col.id;

                return (
                  <div
                    key={col.id}
                    className="card bg-base-200/60 border border-base-300 transition-all"
                  >
                  <div className="card-body p-3.5">
                    {isEditing ? (
                      /* Inline Editor Form */
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-primary">
                            Edit Column: {col.name}
                          </span>
                          <span className="badge badge-neutral badge-xs font-mono">{col.key}</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="form-control">
                            <label className="label py-0.5">
                              <span className="label-text text-[11px]">Header Name (Rename)</span>
                            </label>
                            <input
                              type="text"
                              value={editColName}
                              onChange={(e) => setEditColName(e.target.value)}
                              className="input input-bordered input-xs text-xs font-medium"
                              autoFocus
                            />
                          </div>

                          <div className="form-control">
                            <label className="label py-0.5">
                              <span className="label-text text-[11px]">Data Type</span>
                            </label>
                            <select
                              value={editColType}
                              onChange={(e) => setEditColType(e.target.value as ColumnType)}
                              className="select select-bordered select-xs text-xs"
                            >
                              <option value="text">Text</option>
                              <option value="entity-ref">Organization Reference (Graph Linked)</option>
                              <option value="link">Web Link / Profile URL</option>
                              <option value="email">Email Address</option>
                              <option value="phone">Phone Number</option>
                              <option value="number">Number</option>
                              <option value="date">Date</option>
                              <option value="dropdown">Dropdown</option>
                              <option value="identity">Identity / Name</option>
                              <option value="badge">Badge / Pill Status</option>
                              <option value="memberships">Coalition Memberships</option>
                              <option value="relationships">Network Relationships</option>
                              <option value="roster">Roster Preview</option>
                              <option value="breakdown">Breakdown Counter</option>
                            </select>
                          </div>
                        </div>

                        {selectedCategory !== 'coalitions' && (
                          <div className="form-control">
                            <label className="label py-0.5">
                              <span className="label-text text-[11px]">Scope</span>
                            </label>
                            <select
                              value={editColAppliesTo}
                              onChange={(e) => setEditColAppliesTo(e.target.value as any)}
                              className="select select-bordered select-xs text-xs"
                            >
                              <option value="organization">Organizations Only</option>
                              <option value="individual">Individuals Only</option>
                              <option value="all">All Entities (Both)</option>
                            </select>
                          </div>
                        )}

                        {editColType === 'dropdown' && (
                          <div className="form-control">
                            <label className="label py-0.5">
                              <span className="label-text text-[11px]">Dropdown Choices (comma-separated)</span>
                            </label>
                            <input
                              type="text"
                              value={editColRawOptions}
                              onChange={(e) => setEditColRawOptions(e.target.value)}
                              className="input input-bordered input-xs text-xs"
                              placeholder="Choice 1, Choice 2, Choice 3"
                            />
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-1 border-t border-base-300">
                          <button
                            type="button"
                            onClick={() => setEditingColId(null)}
                            className="btn btn-xs btn-ghost"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveColumnEdit(col.id)}
                            disabled={isSavingEdit}
                            className="btn btn-xs btn-primary gap-1"
                          >
                            <Check className="w-3 h-3" />
                            <span>{isSavingEdit ? 'Saving...' : 'Save Changes'}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* Display Row */
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-base-content">
                                {col.name}
                              </span>
                              <span className="badge badge-neutral badge-xs font-mono text-[10px]">
                                {col.key}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="badge badge-ghost badge-xs text-[10px] font-mono lowercase">
                                {col.type}
                              </span>
                              {col.targetTable === 'entities' && (
                                <span
                                  className={`badge badge-xs text-[10px] ${
                                    col.appliesTo === 'organization'
                                      ? 'badge-info badge-outline'
                                      : col.appliesTo === 'individual'
                                      ? 'badge-success badge-outline'
                                      : 'badge-outline'
                                  }`}
                                >
                                  {col.appliesTo === 'organization'
                                    ? 'Orgs only'
                                    : col.appliesTo === 'individual'
                                    ? 'Individuals only'
                                    : 'All entities'}
                                </span>
                              )}
                              {col.type === 'dropdown' && col.options && (
                                <span className="text-[10px] text-base-content/50">
                                  {col.options.length} choices: {col.options.slice(0, 3).join(', ')}
                                  {col.options.length > 3 ? '...' : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => startEditingColumn(col)}
                            className="btn btn-ghost btn-xs gap-1"
                            title="Rename or edit column"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Delete column "${col.name}"?`)) {
                                onDeleteColumn(col.id);
                              }
                            }}
                            className="btn btn-ghost btn-xs btn-square text-error"
                            title="Delete column"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Action Footer */}
        <div className="modal-action border-t border-base-200 pt-3 mt-4">
          <button onClick={onClose} className="btn btn-sm btn-ghost">
            Done
          </button>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button onClick={onClose}>close</button>
      </form>
    </dialog>
  );
};
