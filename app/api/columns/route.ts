import { NextRequest, NextResponse } from 'next/server';
import { runQuery } from '@/lib/neo4j';
import { CustomColumnDef } from '@/lib/types';

export async function GET() {
  try {
    const rows = await runQuery(`
      MATCH (c:ColumnMeta)
      RETURN c
      ORDER BY coalesce(c.order, 999) ASC, c.name ASC
    `);
    const columns: CustomColumnDef[] = rows.map((r) => r.c);
    return NextResponse.json({ ok: true, columns });
  } catch (error: any) {
    console.error('Error fetching columns:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, targetTable, key, name, type, options, appliesTo, order } = body;

    if (!key || !name || !targetTable) {
      return NextResponse.json(
        { ok: false, error: 'key, name, and targetTable are required' },
        { status: 400 }
      );
    }

    const colId = id || `col_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const sanitizedKey = key.trim().replace(/[^a-zA-Z0-9_]/g, '_');

    const result = await runQuery(
      `
      MERGE (c:ColumnMeta { id: $id })
      SET c.key = $key,
          c.targetTable = $targetTable,
          c.name = $name,
          c.type = $type,
          c.options = $options,
          c.appliesTo = $appliesTo,
          c.order = $order
      RETURN c
    `,
      {
        id: colId,
        key: sanitizedKey,
        targetTable,
        name: name.trim(),
        type: type || 'text',
        options: options || [],
        appliesTo: appliesTo || 'all',
        order: order !== undefined ? order : 99,
      }
    );

    return NextResponse.json({ ok: true, column: result[0]?.c });
  } catch (error: any) {
    console.error('Error saving column:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, name, type, options, appliesTo, order } = body;

    if (!id) {
      return NextResponse.json({ ok: false, error: 'Column id is required' }, { status: 400 });
    }

    const updates: Record<string, any> = {};
    if (name !== undefined) updates.name = name.trim();
    if (type !== undefined) updates.type = type;
    if (options !== undefined) updates.options = options;
    if (appliesTo !== undefined) updates.appliesTo = appliesTo;
    if (order !== undefined) updates.order = order;

    const result = await runQuery(
      `
      MATCH (c:ColumnMeta)
      WHERE c.id = $id OR c.key = $id
      SET c += $updates
      RETURN c
    `,
      { id, updates }
    );

    if (result.length === 0) {
      return NextResponse.json({ ok: false, error: 'Column not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, column: result[0]?.c });
  } catch (error: any) {
    console.error('Error updating column:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const key = searchParams.get('key');

    if (!id && !key) {
      return NextResponse.json({ ok: false, error: 'id or key is required' }, { status: 400 });
    }

    await runQuery(
      `
      MATCH (c:ColumnMeta)
      WHERE c.id = $id OR c.key = $key
      DETACH DELETE c
    `,
      { id, key }
    );

    return NextResponse.json({ ok: true, message: 'Column removed' });
  } catch (error: any) {
    console.error('Error deleting column:', error);
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
}
