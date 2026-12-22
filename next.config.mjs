/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Rotas removidas: redirects permanentes preservam links e favoritos antigos.
  async redirects() {
    return [
      { source: "/gerencial", destination: "/live-prod-esteiras", permanent: true },
      { source: "/gerencial/inbound/historico-lh-inbound", destination: "/historico-lh-inbound", permanent: true },
      { source: "/gerencial/inbound/inbound-live", destination: "/inbound-live", permanent: true },
      { source: "/gerencial/outbound/historico-lh-outbound", destination: "/historico-lh-outbound", permanent: true },
      { source: "/gerencial/packing/historico-prod-esteiras", destination: "/historico-packing", permanent: true },
      { source: "/gerencial/packing/live-prod-esteiras", destination: "/live-prod-esteiras", permanent: true },
      { source: "/gerencial/packing/live-prod-hc", destination: "/live-prod-hc", permanent: true },
      { source: "/inbound", destination: "/inbound-live", permanent: true },
      { source: "/nova-pagina", destination: "/live-prod-esteiras", permanent: true },
      { source: "/produtividade", destination: "/live-prod-hc", permanent: true },
      { source: "/historico-inbound", destination: "/historico-lh-inbound", permanent: true },
      { source: "/historico-outbound", destination: "/historico-lh-outbound", permanent: true },
      { source: "/teste", destination: "/gerot-geral-gerot", permanent: true },
      { source: "/gerot-kpis-performance", destination: "/gerot-geral-gerot", permanent: true },
      { source: "/gerot-kpis-performance/:group/:slug", destination: "/gerot-:slug", permanent: true },
      { source: "/gerot-lmh-cap-fulfillment", destination: "/gerot-leftover-d0", permanent: true },
      { source: "/projeto-python-raspagem-soc", destination: "/projeto-python-coleta-soc", permanent: true }
    ];
  }
};

export default nextConfig;
