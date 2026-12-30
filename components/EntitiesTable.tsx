'use client';

import React, { useState, useMemo } from 'react';
import { 
  Search, 
  User, 
  Building2, 
  ChevronRight, 
  Columns, 
  Trash2, 
  Edit2,
  Link2,
  Landmark,
  Plus,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download,
  CheckSquare,
  Square,
  Users,
  ExternalLink,
  Mail,
  Phone,
  Globe
} from 'lucide-react';
import { EntityNode, CustomColumnDef, MembershipLink, EntityRelationship, CoalitionNode } from '@/lib/types';

interface EntitiesTableProps {
  entities: EntityNode[];
  coalitions: CoalitionNode[];
  customColumns: CustomColumnDef[];
  memberships: MembershipLink[];
  relationships: EntityRelationship[];
  onSelectEntity: (entity: EntityNode) => void;
  onUpdateEntity: (id: string, updates: Record<string, any>) => Promise<void>;
  onDeleteEntity: (id: string) => Promise<void>;
  onAddEntity: (data: Record<string, any>) => Promise<void>;
  onOpenAddColumn?: () => void;
  onOpenManageColumns?: (colId?: string, category?: 'organizations' | 'individuals' | 'coalitions') => void;
  onOpenAddEntity: () => void;
  onDeleteColumn?: (id: string) => Promise<void>;
  onBulkAddToCoalition?: (entityIds: string[], coalitionId: string, role: string, status: string) => Promise<void>;
  onBulkDelete?: (entityIds: string[]) => Promise<void>;
  onAddRelationship?: (sourceId: string, targetId: string, type: string) => Promise<void>;
  onDeleteRelationship?: (id: string) => Promise<void>;
}

export const EntitiesTable: React.FC<EntitiesTableProps> = ({
  entities,
  coalitions,
  customColumns,
  memberships,
  relationships,
  onSelectEntity,
  onUpdateEntity,
  onDeleteEntity,
  onAddEntity,
  onOpenAddColumn,
  onOpenManageColumns,
  onOpenAddEntity,
  onDeleteColumn,
  onBulkAddToCoalition,
  onBulkDelete,
  onAddRelationship,
  onDeleteRelationship,
}) => {
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterCoalition, setFilterCoalition] = useState<string>('ALL');

  // Sorting
  const [sortField, setSortField] = useState<string>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Inline Cell Editing
  const [editingCell, setEditingCell] = useState<{ id: string; key: string } | null>(null);
  const [editValue, setEditValue] = useState<any>('');

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkCoalitionId, setBulkCoalitionId] = useState('');
  const [bulkRole, setBulkRole] = useState('Member');
  const [isBulkEnrolling, setIsBulkEnrolling] = useState(false);

  // Quick Inline Row Adder (at bottom of table)
  const [quickName, setQuickName] = useState('');
  const [quickType, setQuickType] = useState('Individual');
  const [isQuickAdding, setIsQuickAdding] = useState(false);

  const entityCols = useMemo(() => {
    const raw = customColumns.filter((c) => {
      if (c.targetTable !== 'entities') return false;
      if (filterType === 'Organization') {
        return c.appliesTo === 'organization' || c.appliesTo === 'all' || !c.appliesTo;
      }
      if (filterType === 'Individual') {
        return c.appliesTo === 'individual' || c.appliesTo === 'all' || !c.appliesTo;
      }
      return true; // 'ALL' shows all
    });

    if (filterType === 'ALL') {
      const seen = new Set<string>();
      return raw.filter((col) => {
        if (seen.has(col.key)) return false;
        seen.add(col.key);
        return true;
      });
    }

    return raw;
  }, [customColumns, filterType]);

  // Filter & Sort
  const processedEntities = useMemo(() => {
    let result = entities.filter((ent) => {
      // Type Filter
      if (filterType !== 'ALL' && ent.type.toLowerCase() !== filterType.toLowerCase()) {
        return false;
      }
      // Coalition Filter
      if (filterCoalition !== 'ALL') {
        const isInCoalition = memberships.some(
          (m) => m.entityId === ent.id && m.coalitionId === filterCoalition
        );
        if (!isInCoalition) return false;
      }
      // Search
      if (!search.trim()) return true;
      const term = search.toLowerCase();
      if (ent.name?.toLowerCase().includes(term)) return true;
      if (ent.type?.toLowerCase().includes(term)) return true;
      for (const col of entityCols) {
        if (ent[col.key] && String(ent[col.key]).toLowerCase().includes(term)) {
          return true;
        }
      }
      return false;
    });

    // Sorting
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
  }, [entities, filterType, filterCoalition, search, entityCols, sortField, sortDirection, memberships]);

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
    const currentVal = entities.find((e) => e.id === id)?.[key];
    if (editValue !== currentVal) {
      await onUpdateEntity(id, { [key]: editValue });
    }
    setEditingCell(null);
  };

  // Bulk Selection Handlers
  const handleToggleSelectAll = () => {
    if (selectedIds.size === processedEntities.length && processedEntities.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(processedEntities.map((e) => e.id)));
    }
  };

  const handleToggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExecuteBulkEnroll = async () => {
    if (!bulkCoalitionId || selectedIds.size === 0 || !onBulkAddToCoalition) return;
    setIsBulkEnrolling(true);
    try {
      await onBulkAddToCoalition(Array.from(selectedIds), bulkCoalitionId, bulkRole, 'Active');
      setSelectedIds(new Set());
      setBulkCoalitionId('');
    } finally {
      setIsBulkEnrolling(false);
    }
  };

  const handleExecuteBulkDelete = async () => {
    if (selectedIds.size === 0 || !onBulkDelete) return;
    if (confirm(`Delete ${selectedIds.size} selected entities permanently?`)) {
      await onBulkDelete(Array.from(selectedIds));
      setSelectedIds(new Set());
    }
  };

  // Quick Row Adder Handler
  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) return;
    setIsQuickAdding(true);
    try {
      await onAddEntity({
        name: quickName.trim(),
        type: quickType,
      });
      setQuickName('');
    } finally {
      setIsQuickAdding(false);
    }
  };

  // CSV Export
  const handleExportCSV = () => {
    const headers = ['ID', 'Name', 'Type', ...entityCols.map((c) => c.name), 'Coalitions', 'Relationships'];
    const rows = processedEntities.map((ent) => {
      const coalList = memberships
        .filter((m) => m.entityId === ent.id)
        .map((m) => `${m.coalitionName || m.coalitionId} (${m.role})`)
        .join('; ');
      const relCount = relationships.filter((r) => r.sourceId === ent.id || r.targetId === ent.id).length;

      return [
        ent.id,
        `"${(ent.name || '').replace(/"/g, '""')}"`,
        `"${ent.type}"`,
        ...entityCols.map((c) => `"${String(ent[c.key] ?? '').replace(/"/g, '""')}"`),
        `"${coalList}"`,
        relCount,
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `entities_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderCellContent = (ent: EntityNode, col: CustomColumnDef) => {
    const isEditing = editingCell?.id === ent.id && editingCell?.key === col.key;
    const val = ent[col.key];

    // 1. Identity / Name column
    if (col.type === 'identity' || col.key === 'name') {
      return (
        <div className="flex items-center gap-2.5">
          <div className="avatar">
            <div className="rounded-md w-7 h-7 text-xs font-semibold overflow-hidden flex items-center justify-center bg-white border border-base-300 shadow-sm text-neutral">
              {ent.avatarUrl ? (
                <img
                  src={ent.avatarUrl}
                  alt={ent.name}
                  className="w-full h-full object-contain p-0.5"
                />
              ) : ent.type === 'Organization' ? (
                <Building2 className="w-3.5 h-3.5 text-neutral/70" />
              ) : (
                <User className="w-3.5 h-3.5 text-neutral/70" />
              )}
            </div>
          </div>

          {isEditing ? (
            <input
              type="text"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onBlur={() => handleBlurOrEnter(ent.id, col.key)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleBlurOrEnter(ent.id, col.key);
                if (e.key === 'Escape') setEditingCell(null);
              }}
              autoFocus
              className="input input-bordered input-xs font-medium w-full"
            />
          ) : (
            <span
              onClick={(e) => {
                e.stopPropagation();
                startEditing(ent.id, col.key, ent[col.key] || ent.name);
              }}
              className="font-medium hover:underline hover:text-primary cursor-text"
              title={`Click to edit ${col.name}`}
            >
              {ent[col.key] || ent.name}
            </span>
          )}
        </div>
      );
    }

    // 2. Type / Badge column
    if (col.type === 'badge' || col.key === 'type') {
      return isEditing ? (
        <select
          value={editValue}
          onChange={(e) => {
            setEditValue(e.target.value);
            onUpdateEntity(ent.id, { [col.key]: e.target.value });
            setEditingCell(null);
          }}
          onBlur={() => setEditingCell(null)}
          autoFocus
          className="select select-bordered select-xs"
        >
          <option value="Organization">Organization</option>
          <option value="Individual">Individual</option>
          <option value="Custom">Custom...</option>
        </select>
      ) : (
        <span
          onClick={(e) => {
            e.stopPropagation();
            startEditing(ent.id, col.key, ent[col.key] || ent.type);
          }}
          className={`badge badge-sm cursor-pointer ${
            (ent[col.key] || ent.type) === 'Organization'
              ? 'badge-secondary badge-outline'
              : 'badge-primary badge-outline'
          }`}
        >
          {ent[col.key] || ent.type}
        </span>
      );
    }

    // 3. Coalition Memberships column
    if (col.type === 'memberships' || col.key === 'memberships') {
      const entMemberships = memberships.filter((m) => m.entityId === ent.id);
      return (
        <div className="flex flex-wrap gap-1 max-w-xs">
          {entMemberships.length === 0 ? (
            <span className="opacity-30 italic text-xs">No coalitions</span>
          ) : (
            entMemberships.map((m) => (
              <span
                key={m.id}
                className="badge badge-sm badge-neutral gap-1 text-[11px]"
                title={`${m.coalitionName || m.coalitionId} (${m.role})`}
              >
                <Landmark className="w-2.5 h-2.5" />
                <span className="truncate max-w-[110px]">
                  {m.coalitionName || m.coalitionId}
                </span>
              </span>
            ))
          )}
        </div>
      );
    }

    // 4. Relationships column
    if (col.type === 'relationships' || col.key === 'relationships') {
      const entRels = relationships.filter(
        (r) => r.sourceId === ent.id || r.targetId === ent.id
      );
      return (
        <div className="flex items-center justify-center">
          <span className="badge badge-ghost badge-sm gap-1 font-mono">
            <Link2 className="w-3 h-3 text-primary" />
            <span>{entRels.length}</span>
          </span>
        </div>
      );
    }

    // 4b. Affiliated Organization (Knowledge Graph Edge)
    if (col.type === 'entity-ref' || col.key === 'affiliation') {
      const connectedOrgs = relationships
        .filter((r) => r.sourceId === ent.id || r.targetId === ent.id)
        .map((r) => {
          const otherId = r.sourceId === ent.id ? r.targetId : r.sourceId;
          const org = entities.find((e) => e.id === otherId && e.type === 'Organization');
          if (!org) return null;
          return { relId: r.id, relType: r.type, org };
        })
        .filter(Boolean) as { relId: string; relType: string; org: EntityNode }[];

      if (isEditing) {
        const orgOptions = entities.filter((e) => e.type === 'Organization');
        return (
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <select
              value={editValue}
              onChange={async (e) => {
                const targetOrgId = e.target.value;
                setEditValue(targetOrgId);
                // Clean up previous affiliation relationships
                for (const aff of connectedOrgs) {
                  if (onDeleteRelationship) await onDeleteRelationship(aff.relId);
                }
                if (targetOrgId) {
                  const selectedOrg = entities.find((o) => o.id === targetOrgId);
                  const edgeType = ent.role && /ceo|vp|director|president|founder|chief|head|lead/i.test(ent.role)
                    ? 'EXECUTIVE_AT'
                    : 'WORKS_AT';
                  if (onAddRelationship) {
                    await onAddRelationship(ent.id, targetOrgId, edgeType);
                  }
                  if (selectedOrg) {
                    await onUpdateEntity(ent.id, { affiliation: selectedOrg.name });
                  }
                } else {
                  await onUpdateEntity(ent.id, { affiliation: '' });
                }
                setEditingCell(null);
              }}
              onBlur={() => setEditingCell(null)}
              autoFocus
              className="select select-bordered select-xs w-full max-w-[210px] text-xs font-medium"
            >
              <option value="">-- No Affiliation (Unlinked) --</option>
              {orgOptions.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} {org.sector ? `(${org.sector})` : ''}
                </option>
              ))}
            </select>
          </div>
        );
      }

      return (
        <div className="flex items-center gap-1.5 group/affil">
          {connectedOrgs.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1">
              {connectedOrgs.map(({ relId, relType, org }) => (
                <button
                  key={relId}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectEntity(org);
                  }}
                  className="badge badge-sm badge-secondary badge-outline gap-1.5 py-2.5 px-2 hover:bg-secondary hover:text-secondary-content transition-all cursor-pointer font-medium text-xs max-w-[210px] truncate"
                  title={`Jump to Organization in Graph: ${org.name} (${relType})`}
                >
                  <div className="w-3.5 h-3.5 rounded overflow-hidden flex items-center justify-center bg-white border border-base-300 flex-shrink-0">
                    {org.avatarUrl ? (
                      <img src={org.avatarUrl} alt={org.name} className="w-full h-full object-contain" />
                    ) : (
                      <Building2 className="w-2.5 h-2.5 text-neutral" />
                    )}
                  </div>
                  <span className="truncate">{org.name}</span>
                  <span className="badge badge-xs badge-ghost text-[9px] opacity-75 font-mono">{relType}</span>
                </button>
              ))}
            </div>
          ) : ent.affiliation ? (
            <span
              onClick={(e) => {
                e.stopPropagation();
                const match = entities.find(
                  (o) => o.type === 'Organization' && o.name.toLowerCase() === String(ent.affiliation).toLowerCase()
                );
                startEditing(ent.id, col.key, match ? match.id : '');
              }}
              className="badge badge-sm badge-ghost gap-1 cursor-pointer hover:badge-primary text-xs"
              title="Unlinked text: click to link to an Organization in the knowledge graph"
            >
              <Building2 className="w-3 h-3 opacity-60" />
              <span>{ent.affiliation}</span>
              <span className="text-[9px] opacity-60 italic">(unlinked)</span>
            </span>
          ) : (
            <span
              onClick={(e) => {
                e.stopPropagation();
                startEditing(ent.id, col.key, '');
              }}
              className="opacity-30 italic text-xs hover:text-primary cursor-pointer"
              title="Click to link to an Organization in the knowledge graph"
            >
              + Link Org
            </span>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              startEditing(ent.id, col.key, connectedOrgs[0]?.org.id || '');
            }}
            className="opacity-0 group-hover/affil:opacity-100 p-0.5 hover:text-primary transition-opacity"
            title="Link or change organization relationship"
          >
            <Edit2 className="w-2.5 h-2.5 text-base-content/50" />
          </button>
        </div>
      );
    }

    // 5. Standard Data Columns (text, number, date, dropdown)
    if (isEditing) {
      if (col.type === 'dropdown') {
        return (
          <select
            value={editValue}
            onChange={(e) => {
              setEditValue(e.target.value);
              onUpdateEntity(ent.id, { [col.key]: e.target.value });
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
          type={
            col.type === 'number'
              ? 'number'
              : col.type === 'date'
              ? 'date'
              : col.type === 'email'
              ? 'email'
              : col.type === 'phone'
              ? 'tel'
              : col.type === 'link'
              ? 'url'
              : 'text'
          }
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={() => handleBlurOrEnter(ent.id, col.key)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleBlurOrEnter(ent.id, col.key);
            if (e.key === 'Escape') setEditingCell(null);
          }}
          autoFocus
          className="input input-bordered input-xs w-full"
        />
      );
    }

    const strVal = val !== undefined && val !== null ? String(val).trim() : '';

    if (!strVal) {
      return (
        <div
          onClick={(e) => {
            e.stopPropagation();
            startEditing(ent.id, col.key, '');
          }}
          className="cursor-text hover:text-primary transition-colors opacity-30 italic text-xs py-0.5"
          title={`Click to add ${col.name}`}
        >
          -
        </div>
      );
    }

    // Link / URL rendering
    const isLink =
      col.type === 'link' ||
      col.key === 'linkedin' ||
      col.key === 'website' ||
      strVal.startsWith('http://') ||
      strVal.startsWith('https://') ||
      strVal.includes('linkedin.com/');

    if (isLink) {
      const href = strVal.startsWith('http') ? strVal : `https://${strVal}`;
      const displayText = strVal.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
      return (
        <div className="flex items-center gap-1.5 group/cell">
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-primary hover:underline font-medium text-xs truncate max-w-[170px]"
            title={`Open: ${href}`}
          >
            <ExternalLink className="w-3 h-3 flex-shrink-0 opacity-75" />
            <span className="truncate">{displayText}</span>
          </a>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              startEditing(ent.id, col.key, strVal);
            }}
            className="opacity-0 group-hover/cell:opacity-100 p-0.5 hover:text-primary transition-opacity"
            title={`Edit ${col.name}`}
          >
            <Edit2 className="w-2.5 h-2.5 text-base-content/50" />
          </button>
        </div>
      );
    }

    // Email rendering
    const isEmail =
      col.type === 'email' ||
      col.key === 'email' ||
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strVal);

    if (isEmail) {
      return (
        <div className="flex items-center gap-1.5 group/cell">
          <a
            href={`mailto:${strVal}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-primary hover:underline text-xs truncate max-w-[170px]"
            title={`Send email to ${strVal}`}
          >
            <Mail className="w-3 h-3 flex-shrink-0 opacity-75" />
            <span className="truncate">{strVal}</span>
          </a>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              startEditing(ent.id, col.key, strVal);
            }}
            className="opacity-0 group-hover/cell:opacity-100 p-0.5 hover:text-primary transition-opacity"
            title={`Edit ${col.name}`}
          >
            <Edit2 className="w-2.5 h-2.5 text-base-content/50" />
          </button>
        </div>
      );
    }

    // Phone rendering
    const isPhone = col.type === 'phone' || col.key === 'phone';

    if (isPhone) {
      return (
        <div className="flex items-center gap-1.5 group/cell">
          <a
            href={`tel:${strVal.replace(/[^0-9+]/g, '')}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-primary hover:underline text-xs truncate max-w-[150px]"
            title={`Call ${strVal}`}
          >
            <Phone className="w-3 h-3 flex-shrink-0 opacity-75" />
            <span className="truncate">{strVal}</span>
          </a>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              startEditing(ent.id, col.key, strVal);
            }}
            className="opacity-0 group-hover/cell:opacity-100 p-0.5 hover:text-primary transition-opacity"
            title={`Edit ${col.name}`}
          >
            <Edit2 className="w-2.5 h-2.5 text-base-content/50" />
          </button>
        </div>
      );
    }

    return (
      <div
        onClick={(e) => {
          e.stopPropagation();
          startEditing(ent.id, col.key, val);
        }}
        className="cursor-text hover:text-primary transition-colors text-xs"
      >
        <span>{strVal}</span>
      </div>
    );
  };

  return (
    <div className="card bg-base-100 shadow-sm border border-base-200 h-full flex flex-col overflow-hidden">
      {/* Top Toolbar */}
      <div className="p-3.5 border-b border-base-200 flex flex-wrap items-center justify-between gap-3 bg-base-100">
        <div className="flex items-center gap-3 flex-wrap flex-1 min-w-[280px]">
          {/* Search */}
          <div className="relative w-full sm:w-64">
            <input
              type="text"
              placeholder="Search entities, roles, tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input input-sm input-bordered w-full pl-8"
            />
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-base-content/40 pointer-events-none" />
          </div>

          {/* Type Segmented Filter */}
          <div className="join">
            <button
              onClick={() => setFilterType('ALL')}
              className={`btn btn-sm join-item ${
                filterType === 'ALL' ? 'btn-primary' : 'btn-outline'
              }`}
            >
              All ({entities.length})
            </button>
            <button
              onClick={() => setFilterType('Individual')}
              className={`btn btn-sm join-item gap-1 ${
                filterType === 'Individual' ? 'btn-primary' : 'btn-outline'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Individuals</span>
            </button>
            <button
              onClick={() => setFilterType('Organization')}
              className={`btn btn-sm join-item gap-1 ${
                filterType === 'Organization' ? 'btn-primary' : 'btn-outline'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Organizations</span>
            </button>
          </div>

          {/* Coalition Filter */}
          {coalitions.length > 0 && (
            <select
              value={filterCoalition}
              onChange={(e) => setFilterCoalition(e.target.value)}
              className="select select-bordered select-sm max-w-[180px] text-xs"
            >
              <option value="ALL">All Coalitions</option>
              {coalitions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Action Buttons */}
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
            onClick={() => {
              const cat = filterType === 'Organization' ? 'organizations' : filterType === 'Individual' ? 'individuals' : 'organizations';
              if (onOpenManageColumns) onOpenManageColumns(undefined, cat);
              else onOpenAddColumn?.();
            }}
            className="btn btn-sm btn-outline gap-1.5"
            title="Manage, rename, configure and add columns"
          >
            <Columns className="w-3.5 h-3.5" />
            <span>
              {filterType === 'Organization'
                ? 'Org Columns'
                : filterType === 'Individual'
                ? 'Individual Columns'
                : 'Columns'}
            </span>
          </button>

          <button
            onClick={onOpenAddEntity}
            className="btn btn-sm btn-primary gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Entity</span>
          </button>
        </div>
      </div>

      {/* Bulk Action Bar (when rows are selected) */}
      {selectedIds.size > 0 && (
        <div className="bg-primary/10 border-b border-primary/20 px-4 py-2 flex items-center justify-between text-xs animate-in fade-in duration-150">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-primary">
              {selectedIds.size} {selectedIds.size === 1 ? 'entity' : 'entities'} selected
            </span>

            {/* Quick Bulk Enroll in Coalition */}
            {coalitions.length > 0 && (
              <div className="flex items-center gap-1.5">
                <select
                  value={bulkCoalitionId}
                  onChange={(e) => setBulkCoalitionId(e.target.value)}
                  className="select select-xs select-bordered bg-base-100"
                >
                  <option value="">Enroll in Coalition...</option>
                  {coalitions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  placeholder="Role (e.g. Member)"
                  value={bulkRole}
                  onChange={(e) => setBulkRole(e.target.value)}
                  className="input input-xs input-bordered bg-base-100 w-28"
                />

                <button
                  onClick={handleExecuteBulkEnroll}
                  disabled={!bulkCoalitionId || isBulkEnrolling}
                  className="btn btn-xs btn-primary gap-1"
                >
                  <span>{isBulkEnrolling ? 'Enrolling...' : 'Apply'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExecuteBulkDelete}
              className="btn btn-xs btn-error btn-outline gap-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>Delete Selected</span>
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="btn btn-xs btn-ghost"
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* Main Table */}
      <div className="flex-1 overflow-auto">
        <table className="table table-sm table-zebra table-pin-rows w-full">
          <thead>
            <tr className="bg-base-200 text-xs font-semibold uppercase tracking-wider text-base-content/70">
              <th className="w-10 text-center">
                <input
                  type="checkbox"
                  checked={selectedIds.size === processedEntities.length && processedEntities.length > 0}
                  onChange={handleToggleSelectAll}
                  className="checkbox checkbox-xs"
                />
              </th>

              {/* Dynamic Columns */}
              {entityCols.map((col) => (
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
                            const cat = col.appliesTo === 'individual' ? 'individuals' : 'organizations';
                            onOpenManageColumns(col.id, cat);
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

              <th className="w-16 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {processedEntities.length === 0 ? (
              <tr>
                <td
                  colSpan={2 + entityCols.length}
                  className="text-center py-16 text-base-content/50"
                >
                  <div className="flex flex-col items-center justify-center gap-2">
                    <User className="w-8 h-8 opacity-30" />
                    <p className="font-medium text-sm">No entities match your filter</p>
                    <p className="text-xs opacity-70">
                      Use the quick row at the bottom or click &quot;Add Entity&quot; above to create one.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              processedEntities.map((ent) => {
                const isSelected = selectedIds.has(ent.id);

                return (
                  <tr
                    key={ent.id}
                    className={`hover cursor-pointer transition-colors ${
                      isSelected ? '!bg-primary/5' : ''
                    }`}
                    onClick={(e) => {
                      if (
                        (e.target as HTMLElement).tagName.toLowerCase() === 'input' ||
                        (e.target as HTMLElement).tagName.toLowerCase() === 'select' ||
                        (e.target as HTMLElement).closest('button')
                      ) {
                        return;
                      }
                      onSelectEntity(ent);
                    }}
                  >
                    {/* Row Select Checkbox */}
                    <td className="text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleSelectRow(ent.id)}
                        className="checkbox checkbox-xs"
                      />
                    </td>

                    {/* All Dynamic Columns */}
                    {entityCols.map((col) => (
                      <td key={col.id} className={col.type === 'relationships' ? 'text-center' : ''}>
                        {renderCellContent(ent, col)}
                      </td>
                    ))}

                    {/* Actions */}
                    <td className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectEntity(ent);
                          }}
                          className="btn btn-ghost btn-xs btn-square"
                          title="Open Inspector"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`Delete ${ent.name}?`)) onDeleteEntity(ent.id);
                          }}
                          className="btn btn-ghost btn-xs btn-square text-error"
                          title="Delete Entity"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}

            {/* Quick Row Adder (Airtable / Excel style at bottom) */}
            <tr className="bg-base-200/40 border-t-2 border-base-300">
              <td className="text-center opacity-40">
                <Plus className="w-3.5 h-3.5 mx-auto" />
              </td>
              <td>
                <form onSubmit={handleQuickAdd} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="+ Type new name & press Enter..."
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                    className="input input-xs input-ghost w-full focus:bg-base-100 focus:input-bordered text-xs"
                    disabled={isQuickAdding}
                  />
                </form>
              </td>
              <td>
                <select
                  value={quickType}
                  onChange={(e) => setQuickType(e.target.value)}
                  className="select select-xs select-ghost focus:bg-base-100 focus:select-bordered text-xs"
                >
                  <option value="Individual">Individual</option>
                  <option value="Organization">Organization</option>
                </select>
              </td>
              <td colSpan={Math.max(1, entityCols.length - 1)} className="text-right pr-4">
                {quickName.trim() && (
                  <button
                    onClick={handleQuickAdd}
                    disabled={isQuickAdding}
                    className="btn btn-xs btn-primary gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{isQuickAdding ? 'Adding...' : 'Add Row'}</span>
                  </button>
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Table Footer */}
      <div className="p-3 border-t border-base-200 bg-base-100 flex items-center justify-between text-xs text-base-content/60">
        <div>
          Showing <span className="font-semibold text-base-content">{processedEntities.length}</span> of{' '}
          <span className="font-semibold text-base-content">{entities.length}</span> entities
        </div>
        <div className="flex items-center gap-4">
          <span>{customColumns.length} Custom Columns</span>
          <span>{memberships.length} Active Memberships</span>
        </div>
      </div>
    </div>
  );
};
