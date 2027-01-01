import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // next dev would otherwise rewrite AGENTS.md (the adekit router) on every run. The version-matched
  // Next.js docs it points to are referenced from .ai/rules/nextjs.md instead.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
