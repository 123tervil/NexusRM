import { NextRequest, NextResponse } from 'next/server';
import { runQuery } from '@/lib/neo4j';
import { EntityNode } from '@/lib/types';

export async function GET() {
  try {
    const rows = await runQuery(`
      MATCH (e:Entity)
      RETURN e
      ORDER BY e.name ASC
    `);
    const entities: EntityNode[] = rows.map((r) => r.e);
    return NextResponse.json({ ok: true, entities });
  } catch (error: any) {
    console.error('Error fetching entities:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, name, type, ...rest } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ ok: false, error: 'Entity name is required' }, { status: 400 });
    }

    const entityId = id || `ent_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    const incomingProps = (rest as any).properties && typeof (rest as any).properties === 'object' ? (rest as any).properties : {};
    const flatRest = { ...rest, ...incomingProps };
    delete (flatRest as any).properties;

    const props: Record<string, any> = {
      ...flatRest,
      id: entityId,
      name: name.trim(),
      type: type || 'Individual',
      createdAt: now,
      updatedAt: now,
    };

    // Filter out undefined/null properties to keep Cypher happy
    for (const key of Object.keys(props)) {
      if (props[key] === undefined || props[key] === null) {
        delete props[key];
      }
    }

    const result = await runQuery(
      `
      MERGE (e:Entity { id: $id })
      SET e = $props
      RETURN e
    `,
      { id: entityId, props }
    );

    return NextResponse.json({ ok: true, entity: result[0]?.e });
  } catch (error: any) {
    console.error('Error creating entity:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ ok: false, error: 'Entity id is required' }, { status: 400 });
    }

    const incomingProps = (updates as any).properties && typeof (updates as any).properties === 'object' ? (updates as any).properties : {};
    const flatUpdates = { ...updates, ...incomingProps };
    delete (flatUpdates as any).properties;

    const cleanUpdates: Record<string, any> = { ...flatUpdates };
    cleanUpdates.updatedAt = new Date().toISOString();

    // In Cypher, setting null removes a property
    const result = await runQuery(
      `
      MATCH (e:Entity { id: $id })
      SET e += $updates
      RETURN e
    `,
      { id, updates: cleanUpdates }
    );

    if (result.length === 0) {
      return NextResponse.json({ ok: false, error: 'Entity not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, entity: result[0]?.e });
  } catch (error: any) {
    console.error('Error updating entity:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ ok: false, error: 'Entity id is required' }, { status: 400 });
    }

    await runQuery(
      `
      MATCH (e:Entity { id: $id })
      DETACH DELETE e
    `,
      { id }
    );

    return NextResponse.json({ ok: true, message: 'Entity deleted' });
  } catch (error: any) {
    console.error('Error deleting entity:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
