import { NextRequest, NextResponse } from 'next/server';
import { runQuery } from '@/lib/neo4j';
import { CoalitionNode } from '@/lib/types';

export async function GET() {
  try {
    const rows = await runQuery(`
      MATCH (c:Coalition)
      RETURN c
      ORDER BY c.name ASC
    `);
    const coalitions: CoalitionNode[] = rows.map((r) => r.c);
    return NextResponse.json({ ok: true, coalitions });
  } catch (error: any) {
    console.error('Error fetching coalitions:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, name, relationshipFlag, ...rest } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ ok: false, error: 'Coalition name is required' }, { status: 400 });
    }

    const coalId = id || `coal_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    const incomingProps = (rest as any).properties && typeof (rest as any).properties === 'object' ? (rest as any).properties : {};
    const flatRest = { ...rest, ...incomingProps };
    delete (flatRest as any).properties;

    const props: Record<string, any> = {
      ...flatRest,
      id: coalId,
      name: name.trim(),
      relationshipFlag: relationshipFlag || 'Managed by Us',
      createdAt: now,
      updatedAt: now,
    };

    for (const key of Object.keys(props)) {
      if (props[key] === undefined || props[key] === null) {
        delete props[key];
      }
    }

    const result = await runQuery(
      `
      MERGE (c:Coalition { id: $id })
      SET c = $props
      RETURN c
    `,
      { id: coalId, props }
    );

    return NextResponse.json({ ok: true, coalition: result[0]?.c });
  } catch (error: any) {
    console.error('Error creating coalition:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ ok: false, error: 'Coalition id is required' }, { status: 400 });
    }

    const incomingProps = (updates as any).properties && typeof (updates as any).properties === 'object' ? (updates as any).properties : {};
    const flatUpdates = { ...updates, ...incomingProps };
    delete (flatUpdates as any).properties;

    const cleanUpdates: Record<string, any> = { ...flatUpdates };
    cleanUpdates.updatedAt = new Date().toISOString();

    const result = await runQuery(
      `
      MATCH (c:Coalition { id: $id })
      SET c += $updates
      RETURN c
    `,
      { id, updates: cleanUpdates }
    );

    if (result.length === 0) {
      return NextResponse.json({ ok: false, error: 'Coalition not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, coalition: result[0]?.c });
  } catch (error: any) {
    console.error('Error updating coalition:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ ok: false, error: 'Coalition id is required' }, { status: 400 });
    }

    await runQuery(
      `
      MATCH (c:Coalition { id: $id })
      DETACH DELETE c
    `,
      { id }
    );

    return NextResponse.json({ ok: true, message: 'Coalition deleted' });
  } catch (error: any) {
    console.error('Error deleting coalition:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
