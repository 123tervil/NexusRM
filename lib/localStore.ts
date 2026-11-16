import { RMGraphData, EntityNode, CoalitionNode, EntityRelationship, MembershipLink, CustomColumnDef } from './types';

const STORAGE_KEY = 'nexus_rm_graph_state_v1';

export const DEFAULT_GRAPH_DATA: RMGraphData = {
  entities: [],
  coalitions: [],
  relationships: [],
  memberships: [],
  customColumns: [
    // Common / All Entities
    { id: 'col_ent_type', targetTable: 'entities', key: 'type', name: 'Type', type: 'badge', appliesTo: 'all', order: 1.5 },

    // Organizations
    { id: 'col_org_name', targetTable: 'entities', key: 'name', name: 'Organization Name', type: 'identity', appliesTo: 'organization', order: 1 },
    { id: 'col_org_sector', targetTable: 'entities', key: 'sector', name: 'Sector / Domain', type: 'text', appliesTo: 'organization', order: 2 },
    { id: 'col_org_website', targetTable: 'entities', key: 'website', name: 'Website / Location', type: 'text', appliesTo: 'organization', order: 3 },
    { id: 'col_org_hq', targetTable: 'entities', key: 'headquarters', name: 'Headquarters', type: 'text', appliesTo: 'organization', order: 4 },
    { id: 'col_org_mems', targetTable: 'entities', key: 'memberships', name: 'Coalition Memberships', type: 'memberships', appliesTo: 'organization', order: 5 },
    { id: 'col_org_rels', targetTable: 'entities', key: 'relationships', name: 'Relationships', type: 'relationships', appliesTo: 'organization', order: 6 },

    // Individuals
    { id: 'col_ind_name', targetTable: 'entities', key: 'name', name: 'Full Name', type: 'identity', appliesTo: 'individual', order: 1 },
    { id: 'col_ind_role', targetTable: 'entities', key: 'role', name: 'Role / Title', type: 'text', appliesTo: 'individual', order: 2 },
    { id: 'col_ind_affil', targetTable: 'entities', key: 'affiliation', name: 'Affiliation', type: 'text', appliesTo: 'individual', order: 3 },
    { id: 'col_ind_mems', targetTable: 'entities', key: 'memberships', name: 'Coalition Memberships', type: 'memberships', appliesTo: 'individual', order: 4 },
    { id: 'col_ind_rels', targetTable: 'entities', key: 'relationships', name: 'Relationships', type: 'relationships', appliesTo: 'individual', order: 5 },

    // Coalitions
    { id: 'col_coal_name', targetTable: 'coalitions', key: 'name', name: 'Coalition Name', type: 'identity', appliesTo: 'all', order: 1 },
    { id: 'col_coal_flag', targetTable: 'coalitions', key: 'relationshipFlag', name: 'Governance Flag', type: 'badge', appliesTo: 'all', order: 2 },
    { id: 'col_coal_focus', targetTable: 'coalitions', key: 'focusArea', name: 'Focus Area', type: 'text', appliesTo: 'all', order: 3 },
    { id: 'col_coal_lead', targetTable: 'coalitions', key: 'leadOrg', name: 'Lead Org', type: 'text', appliesTo: 'all', order: 4 },
    { id: 'col_coal_roster', targetTable: 'coalitions', key: 'roster', name: 'Roster Preview', type: 'roster', appliesTo: 'all', order: 5 },
    { id: 'col_coal_breakdown', targetTable: 'coalitions', key: 'breakdown', name: 'Breakdown', type: 'breakdown', appliesTo: 'all', order: 6 },
  ],
};

export function getLocalGraphData(): RMGraphData {
  if (typeof window === 'undefined') return DEFAULT_GRAPH_DATA;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_GRAPH_DATA));
      return DEFAULT_GRAPH_DATA;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error('Failed to read from localStorage', e);
    return DEFAULT_GRAPH_DATA;
  }
}

export function saveLocalGraphData(data: RMGraphData): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save to localStorage', e);
  }
}
