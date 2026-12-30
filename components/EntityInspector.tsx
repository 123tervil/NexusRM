'use client';

import React, { useState, useRef } from 'react';
import { 
  X, 
  User, 
  Building2, 
  Landmark, 
  Link2, 
  Plus, 
  Trash2, 
  ArrowRight, 
  Edit2,
  Camera,
  ExternalLink,
  Mail,
  Phone,
  Globe
} from 'lucide-react';
import { 
  EntityNode, 
  CoalitionNode, 
  EntityRelationship, 
  MembershipLink, 
  CustomColumnDef 
} from '@/lib/types';

interface EntityInspectorProps {
  selectedNode: { type: 'entity'; data: EntityNode } | { type: 'coalition'; data: CoalitionNode } | null;
  onClose: () => void;
  allEntities: EntityNode[];
  allCoalitions: CoalitionNode[];
  relationships: EntityRelationship[];
  memberships: MembershipLink[];
  customColumns: CustomColumnDef[];
  onUpdateEntity: (id: string, updates: Record<string, any>) => Promise<void>;
  onUpdateCoalition: (id: string, updates: Record<string, any>) => Promise<void>;
  onDeleteEntity: (id: string) => Promise<void>;
  onDeleteCoalition: (id: string) => Promise<void>;
  onAddRelationship: (sourceId: string, targetId: string, type: string) => Promise<void>;
  onDeleteRelationship: (id: string) => Promise<void>;
  onAddMembership: (entityId: string, coalitionId: string, role: string, status: string) => Promise<void>;
  onDeleteMembership: (id: string) => Promise<void>;
}

export const EntityInspector: React.FC<EntityInspectorProps> = ({
  selectedNode,
  onClose,
  allEntities,
  allCoalitions,
  relationships,
  memberships,
  customColumns,
  onUpdateEntity,
  onUpdateCoalition,
  onDeleteEntity,
  onDeleteCoalition,
  onAddRelationship,
  onDeleteRelationship,
  onAddMembership,
  onDeleteMembership,
}) => {
  // Relationship form state
  const [relTargetId, setRelTargetId] = useState('');
  const [relType, setRelType] = useState('ADVISES');
  const [customRelType, setCustomRelType] = useState('');
  const [isAddingRel, setIsAddingRel] = useState(false);

  // Membership form state
  const [memCoalitionId, setMemCoalitionId] = useState('');
  const [memRole, setMemRole] = useState('Member');
  const [memStatus, setMemStatus] = useState('Active');
  const [isAddingMem, setIsAddingMem] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  if (!selectedNode) return null;

  const isEntity = selectedNode.type === 'entity';
  const entity = isEntity ? (selectedNode.data as EntityNode) : null;
  const coalition = !isEntity ? (selectedNode.data as CoalitionNode) : null;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.ok && data.url) {
        if (isEntity && entity) {
          await onUpdateEntity(entity.id, { avatarUrl: data.url });
        } else if (coalition) {
          await onUpdateCoalition(coalition.id, { logoUrl: data.url });
        }
      }
    } catch (err) {
      console.error('Error uploading image in inspector:', err);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const nodeMemberships = isEntity
    ? memberships.filter((m) => m.entityId === entity?.id)
    : memberships.filter((m) => m.coalitionId === coalition?.id);

  const outgoingRels = isEntity ? relationships.filter((r) => r.sourceId === entity?.id) : [];
  const incomingRels = isEntity ? relationships.filter((r) => r.targetId === entity?.id) : [];

  const handleInlinePropSave = async (key: string, value: any) => {
    if (isEntity && entity) {
      await onUpdateEntity(entity.id, { [key]: value });
    } else if (coalition) {
      await onUpdateCoalition(coalition.id, { [key]: value });
    }
  };

  const handleCreateRelationship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entity || !relTargetId) return;
    const finalType = relType === 'CUSTOM' ? customRelType.trim() || 'RELATED_TO' : relType;
    setIsAddingRel(true);
    try {
      await onAddRelationship(entity.id, relTargetId, finalType);
      setRelTargetId('');
      setCustomRelType('');
    } finally {
      setIsAddingRel(false);
    }
  };

  const handleCreateMembership = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entity || !memCoalitionId) return;
    setIsAddingMem(true);
    try {
      await onAddMembership(entity.id, memCoalitionId, memRole, memStatus);
      setMemCoalitionId('');
      setMemRole('Member');
      setMemStatus('Active');
    } finally {
      setIsAddingMem(false);
    }
  };

  const relevantCustomCols = customColumns.filter((c) => {
    if (!isEntity) return c.targetTable === 'coalitions';
    if (c.targetTable !== 'entities') return false;

    if (entity?.type === 'Organization') {
      if (c.key === 'role' || c.key === 'affiliation' || c.appliesTo === 'individual') return false;
      return true;
    }

    if (entity?.type === 'Individual') {
      if (c.appliesTo === 'organization') return false;
      return true;
    }

    return true;
  });

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-base-100 border-l border-base-200 shadow-2xl flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-base-200 flex items-center justify-between bg-base-100">
        <div className="flex items-center gap-3">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageUpload}
            accept="image/*"
            className="hidden"
          />
          <div
            onClick={() => fileInputRef.current?.click()}
            className="avatar cursor-pointer group relative"
            title="Click to upload/change photo or logo"
          >
            <div
              className="rounded-lg w-12 h-12 text-base font-semibold overflow-hidden flex items-center justify-center border border-base-300 bg-white text-neutral shadow-sm"
            >
              {(isEntity ? entity?.avatarUrl : coalition?.logoUrl) ? (
                <img
                  src={isEntity ? entity?.avatarUrl : coalition?.logoUrl}
                  alt={isEntity ? entity?.name : coalition?.name}
                  className="w-full h-full object-contain p-1"
                />
              ) : !isEntity ? (
                <Landmark className="w-6 h-6 text-neutral/70" />
              ) : entity?.type === 'Organization' ? (
                <Building2 className="w-6 h-6 text-neutral/70" />
              ) : (
                <User className="w-6 h-6 text-neutral/70" />
              )}
            </div>
            <div className="absolute inset-0 bg-black/50 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
              {isUploadingImage ? (
                <span className="loading loading-spinner loading-xs"></span>
              ) : (
                <Camera className="w-4 h-4" />
              )}
            </div>
          </div>
          <div>
            <h2 className="font-bold text-base text-base-content leading-tight">
              {isEntity ? entity?.name : coalition?.name}
            </h2>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="badge badge-primary badge-sm">
                {isEntity ? entity?.type : 'Coalition'}
              </span>
              {!isEntity && (
                <span className="badge badge-neutral badge-sm">
                  {coalition?.relationshipFlag}
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          onClick={onClose}
          className="btn btn-sm btn-ghost btn-circle"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Properties Card */}
        <div className="card bg-base-200/60 border border-base-300">
          <div className="card-body p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-base-content/70">
              <Edit2 className="w-3.5 h-3.5 text-primary" />
              <span>Properties</span>
            </div>

            {/* Name */}
            <div className="form-control">
              <label className="label py-1">
                <span className="label-text text-xs">Name</span>
              </label>
              <input
                type="text"
                defaultValue={isEntity ? entity?.name : coalition?.name}
                onBlur={(e) => handleInlinePropSave('name', e.target.value)}
                className="input input-bordered input-sm bg-base-100"
              />
            </div>

            {/* Type / Flag */}
            {isEntity ? (
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text text-xs">Classification</span>
                </label>
                <input
                  type="text"
                  defaultValue={entity?.type}
                  onBlur={(e) => handleInlinePropSave('type', e.target.value)}
                  className="input input-bordered input-sm bg-base-100"
                />
              </div>
            ) : (
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text text-xs">Governance Flag</span>
                </label>
                <input
                  type="text"
                  defaultValue={coalition?.relationshipFlag}
                  onBlur={(e) => handleInlinePropSave('relationshipFlag', e.target.value)}
                  className="input input-bordered input-sm bg-base-100"
                />
              </div>
            )}

            {/* Dynamic Custom Properties */}
            {relevantCustomCols.map((col) => {
              const currentVal = isEntity ? entity?.[col.key] : coalition?.[col.key];

              if (col.type === 'entity-ref' || col.key === 'affiliation') {
                const affiliatedOrgs = relationships
                  .filter((r) => r.sourceId === entity?.id || r.targetId === entity?.id)
                  .map((r) => {
                    const otherId = r.sourceId === entity?.id ? r.targetId : r.sourceId;
                    const org = allEntities.find((e) => e.id === otherId && e.type === 'Organization');
                    if (!org) return null;
                    return { relId: r.id, relType: r.type, org };
                  })
                  .filter(Boolean) as { relId: string; relType: string; org: EntityNode }[];

                return (
                  <div key={col.id} className="form-control">
                    <label className="label py-1 flex items-center justify-between">
                      <span className="label-text text-xs">{col.name}</span>
                      <span className="text-[10px] text-primary font-mono">Knowledge Graph Edge</span>
                    </label>
                    <div className="space-y-1.5">
                      <select
                        defaultValue={affiliatedOrgs[0]?.org.id || ''}
                        onChange={async (e) => {
                          const targetOrgId = e.target.value;
                          for (const aff of affiliatedOrgs) {
                            await onDeleteRelationship(aff.relId);
                          }
                          if (targetOrgId && entity) {
                            const selOrg = allEntities.find((o) => o.id === targetOrgId);
                            const edgeType = entity.role && /ceo|vp|director|president|founder|chief|head|lead/i.test(entity.role)
                              ? 'EXECUTIVE_AT'
                              : 'WORKS_AT';
                            await onAddRelationship(entity.id, targetOrgId, edgeType);
                            if (selOrg) {
                              await handleInlinePropSave('affiliation', selOrg.name);
                            }
                          } else {
                            await handleInlinePropSave('affiliation', '');
                          }
                        }}
                        className="select select-bordered select-sm bg-base-100 text-xs w-full"
                      >
                        <option value="">-- No Affiliation (Unlinked) --</option>
                        {allEntities
                          .filter((e) => e.type === 'Organization')
                          .map((org) => (
                            <option key={org.id} value={org.id}>
                              {org.name} {org.sector ? `(${org.sector})` : ''}
                            </option>
                          ))}
                      </select>

                      {affiliatedOrgs.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {affiliatedOrgs.map(({ relId, relType, org }) => (
                            <div
                              key={relId}
                              className="badge badge-secondary badge-outline gap-1.5 py-2.5 px-2.5 font-medium text-xs max-w-full truncate"
                              title={`Linked in Graph: ${org.name} via ${relType}`}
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
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div key={col.id} className="form-control">
                  <label className="label py-1">
                    <span className="label-text text-xs">{col.name}</span>
                  </label>
                  {col.type === 'dropdown' ? (
                    <select
                      defaultValue={currentVal || ''}
                      onChange={(e) => handleInlinePropSave(col.key, e.target.value)}
                      className="select select-bordered select-sm bg-base-100 text-xs"
                    >
                      <option value="">-- None --</option>
                      {col.options?.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : col.type === 'link' || col.key === 'linkedin' || col.key === 'website' ? (
                    <div className="join w-full">
                      <input
                        type="url"
                        defaultValue={currentVal || ''}
                        onBlur={(e) => handleInlinePropSave(col.key, e.target.value)}
                        placeholder={col.key === 'linkedin' ? 'https://linkedin.com/in/...' : `Enter ${col.name}`}
                        className="input input-bordered input-sm bg-base-100 text-xs join-item flex-1"
                      />
                      {currentVal && (
                        <a
                          href={String(currentVal).startsWith('http') ? String(currentVal) : `https://${currentVal}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-outline join-item px-2.5"
                          title={`Open ${col.name}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-primary" />
                        </a>
                      )}
                    </div>
                  ) : col.type === 'email' || col.key === 'email' ? (
                    <div className="join w-full">
                      <input
                        type="email"
                        defaultValue={currentVal || ''}
                        onBlur={(e) => handleInlinePropSave(col.key, e.target.value)}
                        placeholder="name@organization.com"
                        className="input input-bordered input-sm bg-base-100 text-xs join-item flex-1"
                      />
                      {currentVal && (
                        <a
                          href={`mailto:${currentVal}`}
                          className="btn btn-sm btn-outline join-item px-2.5"
                          title="Send email"
                        >
                          <Mail className="w-3.5 h-3.5 text-primary" />
                        </a>
                      )}
                    </div>
                  ) : col.type === 'phone' || col.key === 'phone' ? (
                    <div className="join w-full">
                      <input
                        type="tel"
                        defaultValue={currentVal || ''}
                        onBlur={(e) => handleInlinePropSave(col.key, e.target.value)}
                        placeholder="+1 (555) 000-0000"
                        className="input input-bordered input-sm bg-base-100 text-xs join-item flex-1"
                      />
                      {currentVal && (
                        <a
                          href={`tel:${String(currentVal).replace(/[^0-9+]/g, '')}`}
                          className="btn btn-sm btn-outline join-item px-2.5"
                          title="Call phone"
                        >
                          <Phone className="w-3.5 h-3.5 text-primary" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <input
                      type={col.type === 'number' ? 'number' : col.type === 'date' ? 'date' : 'text'}
                      defaultValue={currentVal || ''}
                      onBlur={(e) => handleInlinePropSave(col.key, e.target.value)}
                      placeholder={`Enter ${col.name}`}
                      className="input input-bordered input-sm bg-base-100 text-xs"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Coalition Memberships Card */}
        <div className="card bg-base-200/60 border border-base-300">
          <div className="card-body p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-base-content/70">
              <div className="flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 text-secondary" />
                <span>{isEntity ? 'Coalition Memberships' : 'Enrolled Members'}</span>
              </div>
              <span className="badge badge-sm badge-neutral">{nodeMemberships.length}</span>
            </div>

            <div className="space-y-2">
              {nodeMemberships.length === 0 ? (
                <p className="text-xs opacity-50 italic py-1">No memberships recorded.</p>
              ) : (
                nodeMemberships.map((mem) => (
                  <div
                    key={mem.id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-base-100 border border-base-200 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-base-content">
                        {isEntity ? mem.coalitionName || mem.coalitionId : mem.entityName || mem.entityId}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="badge badge-primary badge-xs">{mem.role}</span>
                        <span className="badge badge-ghost badge-xs opacity-75">{mem.status}</span>
                        {mem.joinedAt && (
                          <span className="text-[10px] opacity-60">Joined {mem.joinedAt}</span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => onDeleteMembership(mem.id)}
                      className="btn btn-ghost btn-xs btn-square text-error"
                      title="Remove membership"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Add to Coalition Form */}
            {isEntity && (
              <form onSubmit={handleCreateMembership} className="pt-2 border-t border-base-300 space-y-2">
                <div className="text-xs font-medium text-base-content/80">Link to Coalition</div>
                <select
                  value={memCoalitionId}
                  onChange={(e) => setMemCoalitionId(e.target.value)}
                  className="select select-bordered select-xs w-full bg-base-100"
                  required
                >
                  <option value="">-- Choose Coalition --</option>
                  {allCoalitions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.relationshipFlag})
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Role (e.g. Co-Lead)"
                    value={memRole}
                    onChange={(e) => setMemRole(e.target.value)}
                    className="input input-bordered input-xs bg-base-100"
                  />
                  <select
                    value={memStatus}
                    onChange={(e) => setMemStatus(e.target.value)}
                    className="select select-bordered select-xs bg-base-100"
                  >
                    <option value="Active">Active</option>
                    <option value="Prospect">Prospect</option>
                    <option value="Steering">Steering</option>
                    <option value="Alumni">Alumni</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={!memCoalitionId || isAddingMem}
                  className="btn btn-xs btn-primary w-full gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isAddingMem ? 'Linking...' : 'Add to Coalition'}</span>
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Entity Relationships Card */}
        {isEntity && (
          <div className="card bg-base-200/60 border border-base-300">
            <div className="card-body p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-base-content/70">
                <div className="flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-accent" />
                  <span>Direct Relationships</span>
                </div>
                <span className="badge badge-sm badge-neutral">
                  {outgoingRels.length + incomingRels.length}
                </span>
              </div>

              <div className="space-y-2">
                {outgoingRels.length === 0 && incomingRels.length === 0 ? (
                  <p className="text-xs opacity-50 italic py-1">No direct relationships.</p>
                ) : (
                  <>
                    {outgoingRels.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-base-100 border border-base-200 text-xs"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="opacity-60">Out:</span>
                          <span className="badge badge-outline badge-sm font-mono text-[10px]">
                            {r.type}
                          </span>
                          <ArrowRight className="w-3 h-3 opacity-40" />
                          <span className="font-semibold text-base-content">
                            {r.targetName || r.targetId}
                          </span>
                        </div>
                        <button
                          onClick={() => onDeleteRelationship(r.id)}
                          className="btn btn-ghost btn-xs btn-square text-error"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                    {incomingRels.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-base-100 border border-base-200 text-xs"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-base-content">
                            {r.sourceName || r.sourceId}
                          </span>
                          <ArrowRight className="w-3 h-3 opacity-40" />
                          <span className="badge badge-outline badge-sm font-mono text-[10px]">
                            {r.type}
                          </span>
                        </div>
                        <button
                          onClick={() => onDeleteRelationship(r.id)}
                          className="btn btn-ghost btn-xs btn-square text-error"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </>
                )}
              </div>

              {/* Add Relationship Form */}
              <form onSubmit={handleCreateRelationship} className="pt-2 border-t border-base-300 space-y-2">
                <div className="text-xs font-medium text-base-content/80">Connect to Another Entity</div>
                <select
                  value={relTargetId}
                  onChange={(e) => setRelTargetId(e.target.value)}
                  className="select select-bordered select-xs w-full bg-base-100"
                  required
                >
                  <option value="">-- Choose Target Entity --</option>
                  {allEntities
                    .filter((e) => e.id !== entity?.id)
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} ({e.type})
                      </option>
                    ))}
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={relType}
                    onChange={(e) => setRelType(e.target.value)}
                    className="select select-bordered select-xs bg-base-100"
                  >
                    <option value="ADVISES">ADVISES</option>
                    <option value="PARTNERED_WITH">PARTNERED_WITH</option>
                    <option value="FUNDER_OF">FUNDER_OF</option>
                    <option value="MEMBER_OF">MEMBER_OF</option>
                    <option value="COLLABORATES_WITH">COLLABORATES_WITH</option>
                    <option value="CUSTOM">Custom Edge...</option>
                  </select>

                  {relType === 'CUSTOM' ? (
                    <input
                      type="text"
                      placeholder="EDGE_TYPE"
                      value={customRelType}
                      onChange={(e) => setCustomRelType(e.target.value.toUpperCase())}
                      className="input input-bordered input-xs bg-base-100 font-mono text-[11px]"
                      required
                    />
                  ) : (
                    <div className="text-[11px] opacity-60 flex items-center px-1 font-mono">
                      -[:{relType}]-&gt;
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!relTargetId || isAddingRel}
                  className="btn btn-xs btn-primary w-full gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isAddingRel ? 'Connecting...' : 'Establish Relationship'}</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-base-200 bg-base-100 flex items-center justify-between">
        <button
          onClick={() => {
            if (confirm(`Are you sure you want to delete ${isEntity ? entity?.name : coalition?.name}?`)) {
              if (isEntity && entity) onDeleteEntity(entity.id);
              if (!isEntity && coalition) onDeleteCoalition(coalition.id);
              onClose();
            }
          }}
          className="btn btn-sm btn-outline btn-error gap-1.5"
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete</span>
        </button>

        <button onClick={onClose} className="btn btn-sm btn-ghost">
          Done
        </button>
      </div>
    </div>
  );
};
