export type ColumnType =
  | 'text'
  | 'number'
  | 'date'
  | 'dropdown'
  | 'identity'
  | 'badge'
  | 'memberships'
  | 'relationships'
  | 'roster'
  | 'breakdown'
  | 'link'
  | 'email'
  | 'phone'
  | 'entity-ref';

export interface CustomColumnDef {
  id: string;
  targetTable: 'entities' | 'coalitions';
  appliesTo?: 'all' | 'individual' | 'organization'; // entity classification filter
  key: string;
  name: string;
  type: ColumnType;
  options?: string[]; // for dropdown choices
  order?: number;
}

export interface EntityNode {
  id: string;
  name: string;
  type: string; // e.g. 'Individual', 'Organization', etc.
  avatarUrl?: string; // photo or logo image URL
  role?: string;
  affiliation?: string;
  linkedin?: string;
  email?: string;
  phone?: string;
  website?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any; // dynamic custom properties directly on the node
}

export interface CoalitionNode {
  id: string;
  name: string;
  relationshipFlag: string; // e.g. 'Managed by Us', 'Partner Coalition', etc.
  logoUrl?: string; // coalition emblem or logo image URL
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any; // dynamic custom properties directly on the node
}

export interface EntityRelationship {
  id: string;
  sourceId: string;
  sourceName?: string;
  targetId: string;
  targetName?: string;
  type: string; // custom edge type (e.g. 'ADVISES', 'PARTNERED_WITH', 'FUNDER_OF')
  properties?: Record<string, any>;
}

export interface MembershipLink {
  id: string;
  entityId: string;
  entityName?: string;
  coalitionId: string;
  coalitionName?: string;
  role: string; // e.g. 'Steering Committee', 'Member', 'Co-Chair'
  status: string; // e.g. 'Active', 'Prospect', 'Lapsed'
  joinedAt?: string;
  properties?: Record<string, any>;
}

export interface RMGraphData {
  entities: EntityNode[];
  coalitions: CoalitionNode[];
  relationships: EntityRelationship[];
  memberships: MembershipLink[];
  customColumns: CustomColumnDef[];
}
