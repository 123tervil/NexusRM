'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from '@/components/Navbar';
import { EntitiesTable } from '@/components/EntitiesTable';
import { CoalitionsTable } from '@/components/CoalitionsTable';
import { EntityInspector } from '@/components/EntityInspector';
import { ManageColumnsModal } from '@/components/ManageColumnsModal';
import { AddEntityModal } from '@/components/AddEntityModal';
import { AddCoalitionModal } from '@/components/AddCoalitionModal';
import { 
  EntityNode, 
  CoalitionNode, 
  CustomColumnDef, 
  EntityRelationship, 
  MembershipLink, 
  RMGraphData 
} from '@/lib/types';
import { getLocalGraphData, saveLocalGraphData } from '@/lib/localStore';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<'entities' | 'coalitions'>('entities');
  const [currentTheme, setCurrentTheme] = useState<string>('dim');

  // Core RM Graph Data
  const [entities, setEntities] = useState<EntityNode[]>([]);
  const [coalitions, setCoalitions] = useState<CoalitionNode[]>([]);
  const [customColumns, setCustomColumns] = useState<CustomColumnDef[]>([]);
  const [relationships, setRelationships] = useState<EntityRelationship[]>([]);
  const [memberships, setMemberships] = useState<MembershipLink[]>([]);

  // Connectivity & Loading
  const [isNeo4jConnected, setIsNeo4jConnected] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Inspector & Modals
  const [selectedNode, setSelectedNode] = useState<
    { type: 'entity'; data: EntityNode } | { type: 'coalition'; data: CoalitionNode } | null
  >(null);
  const [isManageColumnsOpen, setIsManageColumnsOpen] = useState(false);
  const [focusedColumnId, setFocusedColumnId] = useState<string | null>(null);
  const [manageColumnsCategory, setManageColumnsCategory] = useState<'organizations' | 'individuals' | 'coalitions'>('organizations');
  const [isAddEntityOpen, setIsAddEntityOpen] = useState(false);
  const [isAddCoalitionOpen, setIsAddCoalitionOpen] = useState(false);

  // Initialize theme from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('nexus_rm_theme') || 'dim';
      setCurrentTheme(saved);
      document.documentElement.setAttribute('data-theme', saved);
    }
  }, []);

  const handleThemeChange = (theme: string) => {
    setCurrentTheme(theme);
    if (typeof window !== 'undefined') {
      localStorage.setItem('nexus_rm_theme', theme);
      document.documentElement.setAttribute('data-theme', theme);
    }
  };

  // Sync state to local storage fallback
  const syncToLocalStorage = useCallback(
    (
      newEntities: EntityNode[],
      newCoalitions: CoalitionNode[],
      newCols: CustomColumnDef[],
      newRels: EntityRelationship[],
      newMems: MembershipLink[]
    ) => {
      saveLocalGraphData({
        entities: newEntities,
        coalitions: newCoalitions,
        customColumns: newCols,
        relationships: newRels,
        memberships: newMems,
      });
    },
    []
  );

  // Initial Data Fetch
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const healthRes = await fetch('/api/health');
      const health = await healthRes.json();
      setIsNeo4jConnected(Boolean(health.ok));

      if (health.ok) {
        const [entRes, coalRes, colRes, relRes, memRes] = await Promise.all([
          fetch('/api/entities').then((r) => r.json()),
          fetch('/api/coalitions').then((r) => r.json()),
          fetch('/api/columns').then((r) => r.json()),
          fetch('/api/relationships').then((r) => r.json()),
          fetch('/api/memberships').then((r) => r.json()),
        ]);

        const liveEntities: EntityNode[] = entRes.entities || [];
        const liveCoalitions: CoalitionNode[] = coalRes.coalitions || [];
        const liveCols: CustomColumnDef[] = colRes.columns || [];
        const liveRels: EntityRelationship[] = relRes.relationships || [];
        const liveMems: MembershipLink[] = memRes.memberships || [];

        setEntities(liveEntities);
        setCoalitions(liveCoalitions);
        setCustomColumns(liveCols);
        setRelationships(liveRels);
        setMemberships(liveMems);
        syncToLocalStorage(liveEntities, liveCoalitions, liveCols, liveRels, liveMems);
      } else {
        const localData = getLocalGraphData();
        setEntities(localData.entities);
        setCoalitions(localData.coalitions);
        setCustomColumns(localData.customColumns);
        setRelationships(localData.relationships);
        setMemberships(localData.memberships);
      }
    } catch (err) {
      console.error('Failed to fetch from Neo4j, loading local storage', err);
      setIsNeo4jConnected(false);
      const localData = getLocalGraphData();
      setEntities(localData.entities);
      setCoalitions(localData.coalitions);
      setCustomColumns(localData.customColumns);
      setRelationships(localData.relationships);
      setMemberships(localData.memberships);
    } finally {
      setIsLoading(false);
    }
  }, [syncToLocalStorage]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!selectedNode) return;
    if (selectedNode.type === 'entity') {
      const fresh = entities.find((e) => e.id === selectedNode.data.id);
      if (fresh) setSelectedNode({ type: 'entity', data: fresh });
    } else {
      const fresh = coalitions.find((c) => c.id === selectedNode.data.id);
      if (fresh) setSelectedNode({ type: 'coalition', data: fresh });
    }
  }, [entities, coalitions]);

  // Entity Handlers
  const handleAddEntity = async (data: Record<string, any>) => {
    try {
      const res = await fetch('/api/entities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      const newEntity: EntityNode = result.ok
        ? result.entity
        : {
            id: `ent_${Date.now()}`,
            name: data.name,
            type: data.type || 'Individual',
            createdAt: new Date().toISOString(),
            ...data,
          };

      const updated = [newEntity, ...entities];
      setEntities(updated);
      syncToLocalStorage(updated, coalitions, customColumns, relationships, memberships);

      // If an affiliated organization was selected, create the graph relationship edge in Neo4j
      if (data.affiliatedOrgId) {
        const edgeType = data.role && /ceo|vp|director|president|founder|chief|head|lead/i.test(data.role)
          ? 'EXECUTIVE_AT'
          : 'WORKS_AT';
        await handleAddRelationship(newEntity.id, data.affiliatedOrgId, data.relationshipType || edgeType);
      }
    } catch (e) {
      const fallback: EntityNode = {
        id: `ent_${Date.now()}`,
        name: data.name,
        type: data.type || 'Individual',
        createdAt: new Date().toISOString(),
        ...data,
      };
      const updated = [fallback, ...entities];
      setEntities(updated);
      syncToLocalStorage(updated, coalitions, customColumns, relationships, memberships);
    }
  };

  const handleUpdateEntity = async (id: string, updates: Record<string, any>) => {
    const updated = entities.map((e) => (e.id === id ? { ...e, ...updates } : e));
    setEntities(updated);
    syncToLocalStorage(updated, coalitions, customColumns, relationships, memberships);

    try {
      await fetch('/api/entities', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...updates }),
      });
    } catch (e) {
      console.error('Error updating entity on server:', e);
    }
  };

  const handleDeleteEntity = async (id: string) => {
    const updated = entities.filter((e) => e.id !== id);
    const updatedMems = memberships.filter((m) => m.entityId !== id);
    const updatedRels = relationships.filter((r) => r.sourceId !== id && r.targetId !== id);

    setEntities(updated);
    setMemberships(updatedMems);
    setRelationships(updatedRels);
    syncToLocalStorage(updated, coalitions, customColumns, updatedRels, updatedMems);

    if (selectedNode?.data.id === id) setSelectedNode(null);

    try {
      await fetch(`/api/entities?id=${id}`, { method: 'DELETE' });
    } catch (e) {
      console.error('Error deleting entity on server:', e);
    }
  };

  // Bulk Operations
  const handleBulkAddToCoalition = async (
    entityIds: string[],
    coalitionId: string,
    role: string,
    status: string
  ) => {
    const coal = coalitions.find((c) => c.id === coalitionId);
    const newLinks: MembershipLink[] = [];

    for (const entId of entityIds) {
      const ent = entities.find((e) => e.id === entId);
      try {
        const res = await fetch('/api/memberships', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ entityId: entId, coalitionId, role, status }),
        });
        const result = await res.json();
        if (result.ok && result.membership) {
          newLinks.push(result.membership);
        } else {
          newLinks.push({
            id: `mem_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            entityId: entId,
            entityName: ent?.name,
            coalitionId,
            coalitionName: coal?.name,
            role,
            status,
            joinedAt: new Date().toISOString().split('T')[0],
          });
        }
      } catch (err) {
        newLinks.push({
          id: `mem_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          entityId: entId,
          entityName: ent?.name,
          coalitionId,
          coalitionName: coal?.name,
          role,
          status,
          joinedAt: new Date().toISOString().split('T')[0],
        });
      }
    }

    const updatedMems = [...newLinks, ...memberships.filter((m) => !entityIds.includes(m.entityId) || m.coalitionId !== coalitionId)];
    setMemberships(updatedMems);
    syncToLocalStorage(entities, coalitions, customColumns, relationships, updatedMems);
  };

  const handleBulkDelete = async (entityIds: string[]) => {
    const idSet = new Set(entityIds);
    const updated = entities.filter((e) => !idSet.has(e.id));
    const updatedMems = memberships.filter((m) => !idSet.has(m.entityId));
    const updatedRels = relationships.filter((r) => !idSet.has(r.sourceId) && !idSet.has(r.targetId));

    setEntities(updated);
    setMemberships(updatedMems);
    setRelationships(updatedRels);
    syncToLocalStorage(updated, coalitions, customColumns, updatedRels, updatedMems);

    if (selectedNode && idSet.has(selectedNode.data.id)) setSelectedNode(null);

    for (const id of entityIds) {
      try {
        await fetch(`/api/entities?id=${id}`, { method: 'DELETE' });
      } catch (err) {
        console.error('Error bulk deleting entity:', err);
      }
    }
  };

  // Coalition Handlers
  const handleAddCoalition = async (data: Record<string, any>) => {
    try {
      const res = await fetch('/api/coalitions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      const newCoalition: CoalitionNode = result.ok
        ? result.coalition
        : {
            id: `coal_${Date.now()}`,
            name: data.name,
            relationshipFlag: data.relationshipFlag || 'Managed by Us',
            createdAt: new Date().toISOString(),
            ...data,
          };

      const updated = [newCoalition, ...coalitions];
      setCoalitions(updated);
      syncToLocalStorage(entities, updated, customColumns, relationships, memberships);
    } catch (e) {
      const fallback: CoalitionNode = {
        id: `coal_${Date.now()}`,
        name: data.name,
        relationshipFlag: data.relationshipFlag || 'Managed by Us',
        createdAt: new Date().toISOString(),
        ...data,
      };
      const updated = [fallback, ...coalitions];
      setCoalitions(updated);
      syncToLocalStorage(entities, updated, customColumns, relationships, memberships);
    }
  };

  const handleUpdateCoalition = async (id: string, updates: Record<string, any>) => {
    const updated = coalitions.map((c) => (c.id === id ? { ...c, ...updates } : c));
    setCoalitions(updated);
    syncToLocalStorage(entities, updated, customColumns, relationships, memberships);

    try {
      await fetch('/api/coalitions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...updates }),
      });
    } catch (e) {
      console.error('Error updating coalition on server:', e);
    }
  };

  const handleDeleteCoalition = async (id: string) => {
    const updated = coalitions.filter((c) => c.id !== id);
    const updatedMems = memberships.filter((m) => m.coalitionId !== id);

    setCoalitions(updated);
    setMemberships(updatedMems);
    syncToLocalStorage(entities, updated, customColumns, relationships, updatedMems);

    if (selectedNode?.data.id === id) setSelectedNode(null);

    try {
      await fetch(`/api/coalitions?id=${id}`, { method: 'DELETE' });
    } catch (e) {
      console.error('Error deleting coalition on server:', e);
    }
  };

  // Custom Column Handlers
  const handleAddColumn = async (colData: Omit<CustomColumnDef, 'id'>) => {
    try {
      const res = await fetch('/api/columns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(colData),
      });
      const result = await res.json();
      const newCol: CustomColumnDef = result.ok
        ? result.column
        : { id: `col_${Date.now()}`, ...colData };

      const updated = [...customColumns, newCol];
      setCustomColumns(updated);
      syncToLocalStorage(entities, coalitions, updated, relationships, memberships);
    } catch (e) {
      const fallback: CustomColumnDef = { id: `col_${Date.now()}`, ...colData };
      const updated = [...customColumns, fallback];
      setCustomColumns(updated);
      syncToLocalStorage(entities, coalitions, updated, relationships, memberships);
    }
  };

  const handleUpdateColumn = async (id: string, updates: Partial<CustomColumnDef>) => {
    const updated = customColumns.map((c) => (c.id === id ? { ...c, ...updates } : c));
    setCustomColumns(updated);
    syncToLocalStorage(entities, coalitions, updated, relationships, memberships);

    try {
      await fetch('/api/columns', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...updates }),
      });
    } catch (e) {
      console.error('Error updating column on server:', e);
    }
  };

  const handleDeleteColumn = async (id: string) => {
    const updated = customColumns.filter((c) => c.id !== id);
    setCustomColumns(updated);
    syncToLocalStorage(entities, coalitions, updated, relationships, memberships);

    try {
      await fetch(`/api/columns?id=${id}`, { method: 'DELETE' });
    } catch (e) {
      console.error('Error deleting column on server:', e);
    }
  };

  const handleOpenManageColumns = (
    colId?: string,
    category?: 'organizations' | 'individuals' | 'coalitions'
  ) => {
    setFocusedColumnId(colId || null);
    if (category) {
      setManageColumnsCategory(category);
    } else if (activeTab === 'coalitions') {
      setManageColumnsCategory('coalitions');
    } else {
      setManageColumnsCategory('organizations');
    }
    setIsManageColumnsOpen(true);
  };

  // Relationship Handlers
  const handleAddRelationship = async (sourceId: string, targetId: string, type: string) => {
    const sourceNode = entities.find((e) => e.id === sourceId);
    const targetNode = entities.find((e) => e.id === targetId);

    try {
      const res = await fetch('/api/relationships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceId, targetId, type }),
      });
      const result = await res.json();
      const newRel: EntityRelationship = result.ok
        ? result.relationship
        : {
            id: `rel_${Date.now()}`,
            sourceId,
            sourceName: sourceNode?.name,
            targetId,
            targetName: targetNode?.name,
            type,
          };

      const updated = [newRel, ...relationships];
      setRelationships(updated);
      syncToLocalStorage(entities, coalitions, customColumns, updated, memberships);
    } catch (e) {
      const fallback: EntityRelationship = {
        id: `rel_${Date.now()}`,
        sourceId,
        sourceName: sourceNode?.name,
        targetId,
        targetName: targetNode?.name,
        type,
      };
      const updated = [fallback, ...relationships];
      setRelationships(updated);
      syncToLocalStorage(entities, coalitions, customColumns, updated, memberships);
    }
  };

  const handleDeleteRelationship = async (id: string) => {
    const updated = relationships.filter((r) => r.id !== id);
    setRelationships(updated);
    syncToLocalStorage(entities, coalitions, customColumns, updated, memberships);

    try {
      await fetch(`/api/relationships?id=${id}`, { method: 'DELETE' });
    } catch (e) {
      console.error('Error deleting relationship on server:', e);
    }
  };

  // Membership Handlers
  const handleAddMembership = async (
    entityId: string,
    coalitionId: string,
    role: string,
    status: string
  ) => {
    const ent = entities.find((e) => e.id === entityId);
    const coal = coalitions.find((c) => c.id === coalitionId);

    try {
      const res = await fetch('/api/memberships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityId, coalitionId, role, status }),
      });
      const result = await res.json();
      const newMem: MembershipLink = result.ok
        ? result.membership
        : {
            id: `mem_${Date.now()}`,
            entityId,
            entityName: ent?.name,
            coalitionId,
            coalitionName: coal?.name,
            role,
            status,
            joinedAt: new Date().toISOString().split('T')[0],
          };

      const updated = [newMem, ...memberships.filter((m) => !(m.entityId === entityId && m.coalitionId === coalitionId))];
      setMemberships(updated);
      syncToLocalStorage(entities, coalitions, customColumns, relationships, updated);
    } catch (e) {
      const fallback: MembershipLink = {
        id: `mem_${Date.now()}`,
        entityId,
        entityName: ent?.name,
        coalitionId,
        coalitionName: coal?.name,
        role,
        status,
        joinedAt: new Date().toISOString().split('T')[0],
      };
      const updated = [fallback, ...memberships.filter((m) => !(m.entityId === entityId && m.coalitionId === coalitionId))];
      setMemberships(updated);
      syncToLocalStorage(entities, coalitions, customColumns, relationships, updated);
    }
  };

  const handleDeleteMembership = async (id: string) => {
    const updated = memberships.filter((m) => m.id !== id);
    setMemberships(updated);
    syncToLocalStorage(entities, coalitions, customColumns, relationships, updated);

    try {
      await fetch(`/api/memberships?id=${id}`, { method: 'DELETE' });
    } catch (e) {
      console.error('Error deleting membership on server:', e);
    }
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-base-300">
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isNeo4jConnected={isNeo4jConnected}
        entitiesCount={entities.length}
        coalitionsCount={coalitions.length}
        onRefresh={fetchData}
        onOpenAddEntity={() => setIsAddEntityOpen(true)}
        onOpenAddCoalition={() => setIsAddCoalitionOpen(true)}
        onOpenManageColumns={() => handleOpenManageColumns(undefined, activeTab === 'coalitions' ? 'coalitions' : 'organizations')}
        currentTheme={currentTheme}
        onThemeChange={handleThemeChange}
      />

      {/* Main Workspace View */}
      <main className="flex-1 p-4 overflow-hidden relative">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-base-content/50">
            <span className="loading loading-spinner loading-lg text-primary"></span>
            <p className="text-xs font-mono">Syncing graph state with Neo4j...</p>
          </div>
        ) : (
          <>
            {activeTab === 'entities' && (
              <EntitiesTable
                entities={entities}
                coalitions={coalitions}
                customColumns={customColumns}
                memberships={memberships}
                relationships={relationships}
                onSelectEntity={(ent) => setSelectedNode({ type: 'entity', data: ent })}
                onUpdateEntity={handleUpdateEntity}
                onDeleteEntity={handleDeleteEntity}
                onAddEntity={handleAddEntity}
                onOpenManageColumns={handleOpenManageColumns}
                onOpenAddEntity={() => setIsAddEntityOpen(true)}
                onDeleteColumn={handleDeleteColumn}
                onBulkAddToCoalition={handleBulkAddToCoalition}
                onBulkDelete={handleBulkDelete}
                onAddRelationship={handleAddRelationship}
                onDeleteRelationship={handleDeleteRelationship}
              />
            )}

            {activeTab === 'coalitions' && (
              <CoalitionsTable
                coalitions={coalitions}
                allEntities={entities}
                customColumns={customColumns}
                memberships={memberships}
                onSelectCoalition={(coal) => setSelectedNode({ type: 'coalition', data: coal })}
                onUpdateCoalition={handleUpdateCoalition}
                onDeleteCoalition={handleDeleteCoalition}
                onAddCoalition={handleAddCoalition}
                onAddMembership={handleAddMembership}
                onDeleteMembership={handleDeleteMembership}
                onOpenManageColumns={handleOpenManageColumns}
                onOpenAddCoalition={() => setIsAddCoalitionOpen(true)}
                onDeleteColumn={handleDeleteColumn}
              />
            )}
          </>
        )}

        {/* Slide-out Entity Inspector Drawer */}
        <EntityInspector
          selectedNode={selectedNode}
          onClose={() => setSelectedNode(null)}
          allEntities={entities}
          allCoalitions={coalitions}
          relationships={relationships}
          memberships={memberships}
          customColumns={customColumns}
          onUpdateEntity={handleUpdateEntity}
          onUpdateCoalition={handleUpdateCoalition}
          onDeleteEntity={handleDeleteEntity}
          onDeleteCoalition={handleDeleteCoalition}
          onAddRelationship={handleAddRelationship}
          onDeleteRelationship={handleDeleteRelationship}
          onAddMembership={handleAddMembership}
          onDeleteMembership={handleDeleteMembership}
        />
      </main>

      {/* DaisyUI Modals */}
      <ManageColumnsModal
        isOpen={isManageColumnsOpen}
        onClose={() => {
          setIsManageColumnsOpen(false);
          setFocusedColumnId(null);
        }}
        customColumns={customColumns}
        activeCategory={manageColumnsCategory}
        onAddColumn={handleAddColumn}
        onUpdateColumn={handleUpdateColumn}
        onDeleteColumn={handleDeleteColumn}
        initialEditColId={focusedColumnId}
      />

      <AddEntityModal
        isOpen={isAddEntityOpen}
        onClose={() => setIsAddEntityOpen(false)}
        onAddEntity={handleAddEntity}
        customColumns={customColumns}
        allEntities={entities}
      />

      <AddCoalitionModal
        isOpen={isAddCoalitionOpen}
        onClose={() => setIsAddCoalitionOpen(false)}
        onAddCoalition={handleAddCoalition}
        customColumns={customColumns}
      />
    </div>
  );
}
