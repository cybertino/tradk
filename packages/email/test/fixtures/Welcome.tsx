import { Body, Head, Html, Link, Text } from 'react-email';

export default function Welcome({ name }: { name: string }) {
  return (
    <Html lang="en">
      <Head />
      <Body>
        <Text>Hello {name}!</Text>
        <Link href="https://example.com/start">Start here</Link>
      </Body>
    </Html>
  );
}
