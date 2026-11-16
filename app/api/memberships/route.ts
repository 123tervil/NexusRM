import { NextRequest, NextResponse } from 'next/server';
import { runQuery } from '@/lib/neo4j';
import { MembershipLink } from '@/lib/types';

export async function GET() {
  try {
    const rows = await runQuery(`
      MATCH (e:Entity)-[m:MEMBER_OF]->(c:Coalition)
      RETURN coalesce(m.id, toString(id(m))) AS id,
             e.id AS entityId,
             e.name AS entityName,
             c.id AS coalitionId,
             c.name AS coalitionName,
             coalesce(m.role, 'Member') AS role,
             coalesce(m.status, 'Active') AS status,
             m.joinedAt AS joinedAt,
             properties(m) AS properties
    `);

    const memberships: MembershipLink[] = rows.map((row) => ({
      id: String(row.id),
      entityId: row.entityId,
      entityName: row.entityName,
      coalitionId: row.coalitionId,
      coalitionName: row.coalitionName,
      role: row.role,
      status: row.status,
      joinedAt: row.joinedAt,
      properties: row.properties || {},
    }));

    return NextResponse.json({ ok: true, memberships });
  } catch (error: any) {
    console.error('Error fetching memberships:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, entityId, coalitionId, role, status, joinedAt, properties } = body;

    if (!entityId || !coalitionId) {
      return NextResponse.json(
        { ok: false, error: 'entityId and coalitionId are required' },
        { status: 400 }
      );
    }

    const memId = id || `mem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const joinDate = joinedAt || new Date().toISOString().split('T')[0];
    const props = { ...(properties || {}), id: memId };

    const query = `
      MATCH (e:Entity { id: $entityId }), (c:Coalition { id: $coalitionId })
      MERGE (e)-[m:MEMBER_OF]->(c)
      SET m.id = $memId,
          m.role = $role,
          m.status = $status,
          m.joinedAt = $joinDate,
          m += $props
      RETURN m.id AS id, e.id AS entityId, e.name AS entityName, c.id AS coalitionId, c.name AS coalitionName, m.role AS role, m.status AS status, m.joinedAt AS joinedAt, properties(m) AS properties
    `;

    const result = await runQuery(query, {
      entityId,
      coalitionId,
      memId,
      role: role || 'Member',
      status: status || 'Active',
      joinDate,
      props,
    });

    if (result.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Entity or coalition not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, membership: result[0] });
  } catch (error: any) {
    console.error('Error creating membership:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const entityId = searchParams.get('entityId');
    const coalitionId = searchParams.get('coalitionId');

    if (!id && (!entityId || !coalitionId)) {
      return NextResponse.json(
        { ok: false, error: 'id or (entityId and coalitionId) is required' },
        { status: 400 }
      );
    }

    if (id) {
      await runQuery(
        `
        MATCH (e:Entity)-[m:MEMBER_OF]->(c:Coalition)
        WHERE m.id = $id OR toString(id(m)) = $id
        DELETE m
      `,
        { id }
      );
    } else {
      await runQuery(
        `
        MATCH (e:Entity { id: $entityId })-[m:MEMBER_OF]->(c:Coalition { id: $coalitionId })
        DELETE m
      `,
        { entityId, coalitionId }
      );
    }

    return NextResponse.json({ ok: true, message: 'Membership deleted' });
  } catch (error: any) {
    console.error('Error deleting membership:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
