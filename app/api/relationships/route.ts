import { NextRequest, NextResponse } from 'next/server';
import { runQuery } from '@/lib/neo4j';
import { EntityRelationship } from '@/lib/types';

export async function GET() {
  try {
    const rows = await runQuery(`
      MATCH (s:Entity)-[r]->(t:Entity)
      RETURN coalesce(r.id, toString(id(r))) AS id,
             s.id AS sourceId,
             s.name AS sourceName,
             t.id AS targetId,
             t.name AS targetName,
             type(r) AS type,
             properties(r) AS properties
    `);

    const relationships: EntityRelationship[] = rows.map((row) => ({
      id: String(row.id),
      sourceId: row.sourceId,
      sourceName: row.sourceName,
      targetId: row.targetId,
      targetName: row.targetName,
      type: row.type,
      properties: row.properties || {},
    }));

    return NextResponse.json({ ok: true, relationships });
  } catch (error: any) {
    console.error('Error fetching relationships:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, sourceId, targetId, type, properties } = body;

    if (!sourceId || !targetId || !type) {
      return NextResponse.json(
        { ok: false, error: 'sourceId, targetId, and type are required' },
        { status: 400 }
      );
    }

    const relId = id || `rel_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    // Sanitize edge type strictly so it is safe to interpolate as Cypher relationship identifier
    const safeType = type.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_') || 'RELATED_TO';

    const props = { ...(properties || {}), id: relId };

    const query = `
      MATCH (s:Entity { id: $sourceId }), (t:Entity { id: $targetId })
      MERGE (s)-[r:\`${safeType}\`]->(t)
      SET r += $props
      RETURN r.id AS id, s.id AS sourceId, s.name AS sourceName, t.id AS targetId, t.name AS targetName, type(r) AS type, properties(r) AS properties
    `;

    const result = await runQuery(query, { sourceId, targetId, props });

    if (result.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Source or target entity not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, relationship: result[0] });
  } catch (error: any) {
    console.error('Error creating relationship:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const sourceId = searchParams.get('sourceId');
    const targetId = searchParams.get('targetId');

    if (!id && (!sourceId || !targetId)) {
      return NextResponse.json(
        { ok: false, error: 'id or (sourceId and targetId) is required' },
        { status: 400 }
      );
    }

    if (id) {
      await runQuery(
        `
        MATCH (s:Entity)-[r]->(t:Entity)
        WHERE r.id = $id OR toString(id(r)) = $id
        DELETE r
      `,
        { id }
      );
    } else {
      await runQuery(
        `
        MATCH (s:Entity { id: $sourceId })-[r]->(t:Entity { id: $targetId })
        DELETE r
      `,
        { sourceId, targetId }
      );
    }

    return NextResponse.json({ ok: true, message: 'Relationship deleted' });
  } catch (error: any) {
    console.error('Error deleting relationship:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
