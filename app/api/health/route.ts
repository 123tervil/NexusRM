import { NextResponse } from 'next/server';
import { checkNeo4jHealth } from '@/lib/neo4j';

export async function GET() {
  const status = await checkNeo4jHealth();
  return NextResponse.json(status);
}
