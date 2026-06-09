import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    // pdf-parse uses node buffer features — mark as external for server bundling
    serverExternalPackages: ["pdf-parse", "canvas"],
    // Empty turbopack config to suppress the webpack warning in dev mode
    turbopack: {},
};

export default nextConfig;
