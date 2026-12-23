import type { ReactNode } from 'react';
import { Body, Container, Head, Html, Preview } from 'react-email';

/**
 * Styles of the elements are for the light theme. Classes are for the dark
 * one, in clients that support it, and have to win over them. `Body` sets its
 * background on a table inside it too, which can't have a class.
 */
const DARK_STYLES = `
  @media (prefers-color-scheme: dark) {
    .page, .page > table > tbody > tr > td { background-color: #131318 !important; }
    .card { background-color: #1e1e26 !important; }
    .text { color: #ececf1 !important; }
    .muted { color: #a3a3b0 !important; }
    .line { border-color: #383844 !important; }
    .button { background-color: #a987f5 !important; color: #131318 !important; }
  }
`;

export interface EmailLayoutProps {
  /** What clients show next to the subject. */
  preview: string;
  children: ReactNode;
}

export function EmailLayout({ preview, children }: EmailLayoutProps) {
  return (
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style dangerouslySetInnerHTML={{ __html: DARK_STYLES }} />
      </Head>
      <Preview>{preview}</Preview>
      <Body className="page" style={pageStyle}>
        <Container className="card" style={cardStyle}>
          {children}
        </Container>
      </Body>
    </Html>
  );
}

const pageStyle = {
  margin: 0,
  padding: '24px 12px',
  backgroundColor: '#f3f3f6',
  fontFamily: 'Helvetica, Arial, sans-serif',
};

const cardStyle = {
  maxWidth: '560px',
  padding: '32px 24px',
  borderRadius: '8px',
  backgroundColor: '#ffffff',
};
