import neo4j, { Driver, Session, Record as NeoRecord, Integer } from 'neo4j-driver';

const URI = process.env.NEO4J_URI || 'bolt://localhost:7687';
const USER = process.env.NEO4J_USER || 'neo4j';
const PASSWORD = process.env.NEO4J_PASSWORD || 'password1234';

// Global singleton to prevent connection leaks during Next.js hot reloading
declare global {
  var _neo4jDriver: Driver | undefined;
}

export function getNeo4jDriver(): Driver {
  if (!global._neo4jDriver) {
    global._neo4jDriver = neo4j.driver(URI, neo4j.auth.basic(USER, PASSWORD), {
      maxConnectionPoolSize: 50,
      connectionTimeout: 5000,
    });
  }
  return global._neo4jDriver;
}

// Convert Neo4j objects, Integers, and Node records to plain JSON objects
export function serializeNeo4jValue(val: any): any {
  if (val === null || val === undefined) return val;
  if (neo4j.isInt(val)) {
    return val.inSafeRange() ? val.toNumber() : val.toString();
  }
  if (Array.isArray(val)) {
    return val.map(serializeNeo4jValue);
  }
  if (typeof val === 'object') {
    // If it's a Neo4j Node or Relationship
    if ('properties' in val && typeof val.properties === 'object') {
      const obj: Record<string, any> = {};
      for (const [k, v] of Object.entries(val.properties)) {
        obj[k] = serializeNeo4jValue(v);
      }
      return obj;
    }
    const plain: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      plain[k] = serializeNeo4jValue(v);
    }
    return plain;
  }
  return val;
}

export async function runQuery(cypher: string, params: Record<string, any> = {}): Promise<any[]> {
  const driver = getNeo4jDriver();
  const session: Session = driver.session();
  try {
    const result = await session.run(cypher, params);
    return result.records.map((record) => {
      const row: Record<string, any> = {};
      record.keys.forEach((key) => {
        const keyStr = String(key);
        const val = record.get(keyStr);
        row[keyStr] = serializeNeo4jValue(val);
      });
      return row;
    });
  } finally {
    await session.close();
  }
}

export async function checkNeo4jHealth(): Promise<{ ok: boolean; message: string }> {
  try {
    const driver = getNeo4jDriver();
    await driver.verifyConnectivity();
    return { ok: true, message: 'Connected to Neo4j on bolt://localhost:7687' };
  } catch (err: any) {
    return { ok: false, message: err?.message || 'Failed to connect to Neo4j' };
  }
}
