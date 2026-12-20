import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  serverExternalPackages: [
    '@ifct2017/compositions',
    'pdf-parse',
    '@huggingface/transformers',
    '@langchain/textsplitters',
    '@langchain/core',
    'langsmith',
  ],
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
