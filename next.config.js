/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false, // Prevents double-mounting canvas animation loops in dev
  serverExternalPackages: ['neo4j-driver'],
};

module.exports = nextConfig;
