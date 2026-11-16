'use client';

import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Landmark, 
  Users, 
  ChevronRight, 
  Trash2, 
  Edit2,
  Columns, 
  Plus,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  User,
  Building2,
  UserPlus,
  X
} from 'lucide-react';
import { CoalitionNode, CustomColumnDef, MembershipLink, EntityNode } from '@/lib/types';

interface CoalitionsTableProps {
  coalitions: CoalitionNode[];
  allEntities: EntityNode[];
  customColumns: CustomColumnDef[];
  memberships: MembershipLink[];
  onSelectCoalition: (coalition: CoalitionNode) => void;
  onUpdateCoalition: (id: string, updates: Record<string, any>) => Promise<void>;
  onDeleteCoalition: (id: string) => Promise<void>;
  onAddCoalition: (data: Record<string, any>) => Promise<void>;
  onAddMembership: (entityId: string, coalitionId: string, role: string, status: string) => Promise<void>;
  onDeleteMembership: (id: string) => Promise<void>;
  onOpenAddColumn?: () => void;
  onOpenManageColumns?: (colId?: string, category?: 'organizations' | 'individuals' | 'coalitions') => void;
  onOpenAddCoalition: () => void;
  onDeleteColumn?: (id: string) => Promise<void>;
}

export const CoalitionsTable: React.FC<CoalitionsTableProps> = ({
  coalitions,
  allEntities,
  customColumns,
  memberships,
  onSelectCoalition,
  onUpdateCoalition,
  onDeleteCoalition,
  onAddCoalition,
  onAddMembership,
  onDeleteMembership,
  onOpenAddColumn,
  onOpenManageColumns,
  onOpenAddCoalition,
  onDeleteColumn,
}) => {
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<string>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Inline Editing
  const [editingCell, setEditingCell] = useState<{ id: string; key: string } | null>(null);
  const [editValue, setEditValue] = useState<any>('');

  // Quick Row Adder
  const [quickName, setQuickName] = useState('');
  const [quickFlag, setQuickFlag] = useState('Managed by Us');
  const [isQuickAdding, setIsQuickAdding] = useState(false);

  // Dedicated Coalition Roster Modal state
  const [activeRosterCoalition, setActiveRosterCoalition] = useState<CoalitionNode | null>(null);
  const [enrollEntityId, setEnrollEntityId] = useState('');
  const [enrollRole, setEnrollRole] = useState('Member');
  const [enrollStatus, setEnrollStatus] = useState('Active');
  const [isEnrolling, setIsEnrolling] = useState(false);

  const coalCols = useMemo(
    () => customColumns.filter((c) => c.targetTable === 'coalitions'),
    [customColumns]
  );

  const processedCoalitions = useMemo(() => {
    let result = coalitions.filter((c) => {
      if (!search.trim()) return true;
      const term = search.toLowerCase();
      if (c.name?.toLowerCase().includes(term)) return true;
      if (c.relationshipFlag?.toLowerCase().includes(term)) return true;
      for (const col of coalCols) {
        if (c[col.key] && String(c[col.key]).toLowerCase().includes(term)) {
          return true;
        }
      }
      return false;
    });

    result.sort((a, b) => {
      let aVal = a[sortField] ?? '';
      let bVal = b[sortField] ?? '';
      if (typeof aVal === 'string') aVal = aVal.toLowerCase();
      if (typeof bVal === 'string') bVal = bVal.toLowerCase();

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [coalitions, search, coalCols, sortField, sortDirection]);

  const toggleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const startEditing = (id: string, key: string, initialVal: any) => {
    setEditingCell({ id, key });
    setEditValue(initialVal ?? '');
  };

  const handleBlurOrEnter = async (id: string, key: string) => {
    if (!editingCell) return;
    const currentVal = coalitions.find((c) => c.id === id)?.[key];
    if (editValue !== currentVal) {
      await onUpdateCoalition(id, { [key]: editValue });
    }
    setEditingCell(null);
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) return;
    setIsQuickAdding(true);
    try {
      await onAddCoalition({
        name: quickName.trim(),
        relationshipFlag: quickFlag,
      });
      setQuickName('');
    } finally {
      setIsQuickAdding(false);
    }
  };

  const handleEnrollInRoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollEntityId || !activeRosterCoalition) return;
    setIsEnrolling(true);
    try {
      await onAddMembership(enrollEntityId, activeRosterCoalition.id, enrollRole, enrollStatus);
      setEnrollEntityId('');
      setEnrollRole('Member');
      setEnrollStatus('Active');
    } finally {
      setIsEnrolling(false);
    }
  };

  const handleExportCSV = () => {
    const headers = ['ID', 'Name', 'Governance Flag', ...coalCols.map((c) => c.name), 'Total Members', 'Individual Members', 'Org Members'];
    const rows = processedCoalitions.map((c) => {
      const coalMems = memberships.filter((m) => m.coalitionId === c.id);
      const indCount = coalMems.filter((m) => {
        const ent = allEntities.find((e) => e.id === m.entityId);
        return ent?.type !== 'Organization';
      }).length;
      const orgCount = coalMems.length - indCount;

      return [
        c.id,
        `"${(c.name || '').replace(/"/g, '""')}"`,
        `"${c.relationshipFlag || 'Managed by Us'}"`,
        ...coalCols.map((col) => `"${String(c[col.key] ?? '').replace(/"/g, '""')}"`),
        coalMems.length,
        indCount,
        orgCount,
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `coalitions_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderCoalitionCell = (c: CoalitionNode, col: CustomColumnDef) => {
    const isEditing = editingCell?.id === c.id && editingCell?.key === col.key;
    const val = c[col.key];

    // 1. Identity / Name column
    if (col.type === 'identity' || col.key === 'name') {
      return (
        <div className="flex items-center gap-2.5">
          <div className="avatar">
            <div className="rounded-md w-7 h-7 text-xs font-semibold overflow-hidden flex items-center justify-center bg-white border border-base-300 shadow-sm text-neutral">
              {c.logoUrl ? (
                <img
                  src={c.logoUrl}
                  alt={c.name}
                  className="w-full h-full object-contain p-0.5"
                />
              ) : (
                <Landmark className="w-3.5 h-3.5 text-neutral/70" />
              )}
            </div>
          </div>

          {isEditing ? (
            <input
              type="text"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onBlur={() => handleBlurOrEnter(c.id, col.key)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleBlurOrEnter(c.id, col.key);
                if (e.key === 'Escape') setEditingCell(null);
              }}
              autoFocus
              className="input input-bordered input-xs font-medium w-full"
            />
          ) : (
            <span
              onClick={(e) => {
                e.stopPropagation();
                startEditing(c.id, col.key, c.name);
              }}
              className="font-medium hover:underline hover:text-primary cursor-text"
              title={`Click to edit ${col.name}`}
            >
              {c.name}
            </span>
          )}
        </div>
      );
    }

    // 2. Governance Flag / Badge column
    if (col.type === 'badge' || col.key === 'relationshipFlag') {
      return isEditing ? (
        <input
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={() => handleBlurOrEnter(c.id, col.key)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleBlurOrEnter(c.id, col.key);
            if (e.key === 'Escape') setEditingCell(null);
          }}
          autoFocus
          className="input input-bordered input-xs w-full"
        />
      ) : (
        <span
          onClick={(e) => {
            e.stopPropagation();
            startEditing(c.id, col.key, c.relationshipFlag);
          }}
          className={`badge badge-sm cursor-pointer ${
            c.relationshipFlag === 'Managed by Us'
              ? 'badge-primary'
              : 'badge-neutral badge-outline'
          }`}
        >
          {c.relationshipFlag || 'Managed by Us'}
        </span>
      );
    }

    // 3. Roster column
    if (col.type === 'roster' || col.key === 'roster') {
      const coalMembers = memberships.filter((m) => m.coalitionId === c.id);
      return (
        <div className="flex flex-wrap gap-1 max-w-xs">
          {coalMembers.length === 0 ? (
            <span className="opacity-30 italic text-xs">No members enrolled</span>
          ) : (
            coalMembers.slice(0, 3).map((m) => (
              <span
                key={m.id}
                className="badge badge-sm badge-neutral text-xs"
              >
                {m.entityName || m.entityId} ({m.role})
              </span>
            ))
          )}
          {coalMembers.length > 3 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setActiveRosterCoalition(c);
              }}
              className="badge badge-sm badge-ghost text-xs hover:badge-primary"
            >
              +{coalMembers.length - 3} more
            </button>
          )}
        </div>
      );
    }

    // 4. Breakdown column
    if (col.type === 'breakdown' || col.key === 'breakdown') {
      const coalMembers = memberships.filter((m) => m.coalitionId === c.id);
      const indCount = coalMembers.filter((m) => {
        const ent = allEntities.find((e) => e.id === m.entityId);
        return ent?.type !== 'Organization';
      }).length;
      const orgCount = coalMembers.length - indCount;

      return (
        <div className="flex items-center justify-center gap-1.5">
          <span className="badge badge-ghost badge-xs gap-1 font-mono" title={`${indCount} Individuals`}>
            <User className="w-2.5 h-2.5 text-primary" />
            <span>{indCount}</span>
          </span>
          <span className="badge badge-ghost badge-xs gap-1 font-mono" title={`${orgCount} Organizations`}>
            <Building2 className="w-2.5 h-2.5 text-secondary" />
            <span>{orgCount}</span>
          </span>
        </div>
      );
    }

    // 5. Standard Columns (text, number, date, dropdown)
    if (isEditing) {
      if (col.type === 'dropdown') {
        return (
          <select
            value={editValue}
            onChange={(e) => {
              setEditValue(e.target.value);
              onUpdateCoalition(c.id, { [col.key]: e.target.value });
              setEditingCell(null);
            }}
            onBlur={() => setEditingCell(null)}
            autoFocus
            className="select select-bordered select-xs w-full"
          >
            <option value="">-- None --</option>
            {col.options?.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        );
      }

      return (
        <input
          type={col.type === 'number' ? 'number' : col.type === 'date' ? 'date' : 'text'}
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={() => handleBlurOrEnter(c.id, col.key)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleBlurOrEnter(c.id, col.key);
            if (e.key === 'Escape') setEditingCell(null);
          }}
          autoFocus
          className="input input-bordered input-xs w-full"
        />
      );
    }

    return (
      <div
        onClick={(e) => {
          e.stopPropagation();
          startEditing(c.id, col.key, val);
        }}
        className="cursor-text hover:text-primary transition-colors"
      >
        {val !== undefined && val !== null && String(val).trim() !== '' ? (
          <span>{String(val)}</span>
        ) : (
          <span className="opacity-30 italic text-xs">-</span>
        )}
      </div>
    );
  };

  return (
    <div className="card bg-base-100 shadow-sm border border-base-200 h-full flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="p-3.5 border-b border-base-200 flex flex-wrap items-center justify-between gap-3 bg-base-100">
        <div className="flex items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative w-full max-w-xs">
            <input
              type="text"
              placeholder="Search coalitions, focus areas, flags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input input-sm input-bordered w-full pl-8"
            />
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-base-content/40 pointer-events-none" />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="btn btn-sm btn-ghost gap-1.5 border border-base-300"
            title="Export CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Export CSV</span>
          </button>

          <button
            onClick={() => onOpenManageColumns ? onOpenManageColumns(undefined, 'coalitions') : onOpenAddColumn?.()}
            className="btn btn-sm btn-outline gap-1.5"
            title="Manage, rename, configure and add coalition columns"
          >
            <Columns className="w-3.5 h-3.5" />
            <span>Coalition Columns</span>
          </button>

          <button
            onClick={onOpenAddCoalition}
            className="btn btn-sm btn-primary gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Coalition</span>
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-auto">
        <table className="table table-sm table-zebra table-pin-rows w-full">
          <thead>
            <tr className="bg-base-200 text-xs font-semibold uppercase tracking-wider text-base-content/70">
              <th className="w-10 text-center">#</th>

              {/* Dynamic Columns */}
              {coalCols.map((col) => (
                <th
                  key={col.id}
                  className="min-w-[160px] select-none"
                >
                  <div className="flex items-center justify-between group">
                    <div
                      onClick={() => toggleSort(col.key)}
                      className="flex items-center gap-1.5 cursor-pointer hover:text-primary"
                    >
                      <span>{col.name}</span>
                      <span className="badge badge-neutral badge-xs font-mono lowercase opacity-60">
                        {col.type}
                      </span>
                      {sortField === col.key ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-30" />
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      {onOpenManageColumns && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenManageColumns(col.id, 'coalitions');
                          }}
                          className="btn btn-ghost btn-xs btn-square hover:text-primary"
                          title={`Edit or rename ${col.name}`}
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                      )}
                      {onDeleteColumn && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`Remove column "${col.name}"?`)) onDeleteColumn(col.id);
                          }}
                          className="btn btn-ghost btn-xs btn-square hover:text-error"
                          title={`Delete ${col.name} column`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </th>
              ))}

              <th className="w-24 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {processedCoalitions.length === 0 ? (
              <tr>
                <td
                  colSpan={2 + coalCols.length}
                  className="text-center py-16 text-base-content/50"
                >
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Landmark className="w-8 h-8 opacity-30" />
                    <p className="font-medium text-sm">No coalitions found</p>
                    <p className="text-xs opacity-70">
                      Use the quick row at the bottom or click &quot;Add Coalition&quot; above to create one.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              processedCoalitions.map((c, idx) => {
                return (
                  <tr
                    key={c.id}
                    className="hover cursor-pointer transition-colors"
                    onClick={(e) => {
                      if (
                        (e.target as HTMLElement).tagName.toLowerCase() === 'input' ||
                        (e.target as HTMLElement).tagName.toLowerCase() === 'select' ||
                        (e.target as HTMLElement).closest('button')
                      ) {
                        return;
                      }
                      onSelectCoalition(c);
                    }}
                  >
                    {/* Index */}
                    <td className="text-center font-mono text-xs opacity-50">
                      {idx + 1}
                    </td>

                    {/* All Dynamic Columns */}
                    {coalCols.map((col) => (
                      <td key={col.id} className={col.type === 'breakdown' ? 'text-center' : ''}>
                        {renderCoalitionCell(c, col)}
                      </td>
                    ))}

                    {/* Actions */}
                    <td className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveRosterCoalition(c);
                          }}
                          className="btn btn-ghost btn-xs gap-1"
                          title="Open Roster"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span className="text-[11px]">Roster</span>
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`Delete coalition ${c.name}?`)) onDeleteCoalition(c.id);
                          }}
                          className="btn btn-ghost btn-xs btn-square text-error"
                          title="Delete Coalition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}

            {/* Quick Row Adder at bottom */}
            <tr className="bg-base-200/40 border-t-2 border-base-300">
              <td className="text-center opacity-40">
                <Plus className="w-3.5 h-3.5 mx-auto" />
              </td>
              <td>
                <form onSubmit={handleQuickAdd} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="+ Type new coalition name & press Enter..."
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                    className="input input-xs input-ghost w-full focus:bg-base-100 focus:input-bordered text-xs"
                    disabled={isQuickAdding}
                  />
                </form>
              </td>
              <td>
                <select
                  value={quickFlag}
                  onChange={(e) => setQuickFlag(e.target.value)}
                  className="select select-xs select-ghost focus:bg-base-100 focus:select-bordered text-xs"
                >
                  <option value="Managed by Us">Managed by Us</option>
                  <option value="Partner Coalition">Partner Coalition</option>
                  <option value="Observer">Observer</option>
                </select>
              </td>
              <td colSpan={coalCols.length + 3} className="text-right pr-4">
                {quickName.trim() && (
                  <button
                    onClick={handleQuickAdd}
                    disabled={isQuickAdding}
                    className="btn btn-xs btn-primary gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{isQuickAdding ? 'Adding...' : 'Add Coalition'}</span>
                  </button>
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-base-200 bg-base-100 flex items-center justify-between text-xs text-base-content/60">
        <div>
          Showing <span className="font-semibold text-base-content">{processedCoalitions.length}</span> of{' '}
          <span className="font-semibold text-base-content">{coalitions.length}</span> coalitions
        </div>
        <div className="flex items-center gap-4">
          <span>{coalCols.length} Custom Columns</span>
          <span>{memberships.length} Total Enrolled Memberships</span>
        </div>
      </div>

      {/* Coalition Roster Modal */}
      {activeRosterCoalition && (
        <dialog className="modal modal-open modal-bottom sm:modal-middle">
          <div className="modal-box bg-base-100 border border-base-300 shadow-2xl p-6 max-w-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-base-200">
              <div className="flex items-center gap-3">
                <div className="avatar placeholder">
                  <div className="bg-white border border-base-300 text-neutral rounded-lg w-9 h-9 flex items-center justify-center font-bold shadow-sm">
                    {activeRosterCoalition.logoUrl ? (
                      <img
                        src={activeRosterCoalition.logoUrl}
                        alt={activeRosterCoalition.name}
                        className="w-full h-full object-contain p-1"
                      />
                    ) : (
                      <Landmark className="w-5 h-5 text-neutral/70" />
                    )}
                  </div>
                </div>
                <div>
                  <h3 className="font-bold text-lg text-base-content leading-tight">
                    {activeRosterCoalition.name}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="badge badge-primary badge-sm">
                      {activeRosterCoalition.relationshipFlag || 'Managed by Us'}
                    </span>
                    <span className="text-xs text-base-content/60">
                      {memberships.filter((m) => m.coalitionId === activeRosterCoalition.id).length} Enrolled Members
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setActiveRosterCoalition(null)}
                className="btn btn-sm btn-ghost btn-circle"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Member Enrollment Form */}
            <form onSubmit={handleEnrollInRoster} className="my-4 p-3 rounded-lg bg-base-200/60 border border-base-300 flex flex-wrap items-center gap-2">
              <select
                value={enrollEntityId}
                onChange={(e) => setEnrollEntityId(e.target.value)}
                className="select select-bordered select-sm flex-1 min-w-[160px] text-xs"
                required
              >
                <option value="">-- Enroll Individual / Org --</option>
                {allEntities
                  .filter((e) => !memberships.some((m) => m.coalitionId === activeRosterCoalition.id && m.entityId === e.id))
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.type})
                    </option>
                  ))}
              </select>

              <input
                type="text"
                placeholder="Role (e.g. Co-Lead)"
                value={enrollRole}
                onChange={(e) => setEnrollRole(e.target.value)}
                className="input input-bordered input-sm w-32 text-xs"
              />

              <select
                value={enrollStatus}
                onChange={(e) => setEnrollStatus(e.target.value)}
                className="select select-bordered select-sm w-28 text-xs"
              >
                <option value="Active">Active</option>
                <option value="Prospect">Prospect</option>
                <option value="Steering">Steering</option>
                <option value="Alumni">Alumni</option>
              </select>

              <button
                type="submit"
                disabled={!enrollEntityId || isEnrolling}
                className="btn btn-sm btn-primary gap-1"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isEnrolling ? 'Enrolling...' : 'Enroll'}</span>
              </button>
            </form>

            {/* Roster List */}
            <div className="max-h-72 overflow-y-auto space-y-2">
              {memberships.filter((m) => m.coalitionId === activeRosterCoalition.id).length === 0 ? (
                <p className="text-center py-8 text-base-content/50 text-xs italic">
                  No members enrolled yet. Use the selector above to enroll individuals or organizations.
                </p>
              ) : (
                memberships
                  .filter((m) => m.coalitionId === activeRosterCoalition.id)
                  .map((m) => {
                    const ent = allEntities.find((e) => e.id === m.entityId);
                    const isOrg = ent?.type === 'Organization';

                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-base-200 border border-base-300 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="avatar">
                            <div className="rounded w-6 h-6 text-xs font-semibold overflow-hidden flex items-center justify-center bg-white border border-base-300 shadow-sm text-neutral">
                              {ent?.avatarUrl ? (
                                <img
                                  src={ent.avatarUrl}
                                  alt={ent.name}
                                  className="w-full h-full object-contain p-0.5"
                                />
                              ) : isOrg ? (
                                <Building2 className="w-3 h-3 text-neutral/70" />
                              ) : (
                                <User className="w-3 h-3 text-neutral/70" />
                              )}
                            </div>
                          </div>
                          <div>
                            <div className="font-semibold text-base-content">
                              {m.entityName || ent?.name || m.entityId}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="badge badge-primary badge-xs">{m.role}</span>
                              <span className="badge badge-ghost badge-xs opacity-75">{m.status}</span>
                              {m.joinedAt && (
                                <span className="text-[10px] opacity-60">Joined {m.joinedAt}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => onDeleteMembership(m.id)}
                          className="btn btn-ghost btn-xs btn-square text-error"
                          title="Remove from Coalition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
              )}
            </div>

            <div className="modal-action border-t border-base-200 pt-3">
              <button
                onClick={() => setActiveRosterCoalition(null)}
                className="btn btn-sm btn-ghost"
              >
                Close
              </button>
            </div>
          </div>
          <form method="dialog" className="modal-backdrop">
            <button onClick={() => setActiveRosterCoalition(null)}>close</button>
          </form>
        </dialog>
      )}
    </div>
  );
};
