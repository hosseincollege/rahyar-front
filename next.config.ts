import type { NextConfig } from "next";
import packageJson from "./package.json";

const nextConfig: NextConfig = {
  distDir: process.env.RAHYAR_SERVER_MODE === '1'
    ? (process.env.RAHYAR_SERVER_BUILD_DIR || '.next')
    : '.next',
  outputFileTracingIncludes: {
    '/api/provinces/isfahan/systems': ['./src/province-backup/ESF-systems.xlsx'],
    '/api/provinces/isfahan/sites': ['./src/province-backup/ESF-sites.xlsx'],
    '/api/rahcom/bill-identifiers': ['./src/province-backup/ESF-electricity.xlsx'],
  },
  env: {
    NEXT_PUBLIC_APP_VERSION: packageJson.version,
    NEXT_PUBLIC_APP_BUILD_DATE: new Date().toISOString().slice(0, 10),
  },
  async redirects() {
    return [
      { source: '/dashboard/notifications', destination: '/dashboard/events', permanent: true },
      { source: '/dashboard/messages', destination: '/dashboard/events?tab=announcements', permanent: true },
      { source: '/dashboard/history', destination: '/dashboard/events?tab=history', permanent: true },
      { source: '/dashboard/activity', destination: '/dashboard/events?tab=activity', permanent: true },
      { source: '/supply', destination: '/commerce', permanent: true },
      { source: '/supply/:path*', destination: '/commerce/:path*', permanent: true },
      { source: '/commercial/:path*', destination: '/commerce/:path*', permanent: true },
      { source: '/hr/:path*', destination: '/human-resources/:path*', permanent: true },
      { source: '/tickets/:path*', destination: '/support/:path*', permanent: true },
      { source: '/crm', destination: '/commerce', permanent: true },
      { source: '/crm/sales', destination: '/commerce/sales', permanent: true },
      { source: '/inventory', destination: '/commerce/inventory', permanent: true },
      { source: '/inventory/purchasing', destination: '/commerce/purchasing', permanent: true },
      { source: '/purchases', destination: '/commerce/purchasing', permanent: true },
      { source: '/sales', destination: '/commerce/sales', permanent: true },
      { source: '/analysis', destination: '/statistics', permanent: true },
      { source: '/reports', destination: '/statistics/reports', permanent: true },
      { source: '/reports/:path*', destination: '/statistics/reports/:path*', permanent: true },
      { source: '/business-intelligence', destination: '/statistics/business-intelligence', permanent: true },
      { source: '/business-intelligence/:path*', destination: '/statistics/business-intelligence/:path*', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      { source: '/rahcom/bill-identifiers', destination: '/documents/rahcom/bill-identifiers' },
      { source: '/rahcom/inventory', destination: '/documents/rahcom/inventory' },
      { source: '/rahcom/invoices', destination: '/documents/rahcom/invoices' },
      { source: '/rahcom/sites', destination: '/documents/rahcom/sites' },
    ];
  },
};

export default nextConfig;
