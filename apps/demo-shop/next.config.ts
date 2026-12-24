import type { NextConfig } from 'next';

const config: NextConfig = {
  // Node.js loads these itself, as any server package with a database driver. While they're linked from this
  // repository, `next build` bundles them anyway, which works too.
  serverExternalPackages: [
    '@tradk/assets',
    '@tradk/assets-s3',
    '@tradk/assets-sharp',
    '@tradk/db',
    '@tradk/email',
    '@tradk/email-log',
    '@tradk/email-ses',
    '@tradk/email-smtp',
    '@tradk/framework',
    '@tradk/loyalty',
    '@tradk/pdf',
    '@tradk/pdf-react',
    '@tradk/postgres',
    '@tradk/shop',
    '@tradk/sms',
    '@tradk/sms-aws',
    '@tradk/sms-log',
  ],
  // Next.js would write an AGENTS.md here
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
