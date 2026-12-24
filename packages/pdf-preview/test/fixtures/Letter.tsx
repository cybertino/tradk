import { Document, Page, Text } from '@react-pdf/renderer';

export default function Letter({ name, at }: { name: string; at: Date }) {
  return (
    <Document title={`${name}, ${at.getUTCFullYear()}`}>
      <Page>
        <Text>Dear {name}</Text>
      </Page>
    </Document>
  );
}
