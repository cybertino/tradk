import { Document, Page, Text } from '@react-pdf/renderer';

export default function Letter({
  name,
  pages,
}: {
  name: string;
  pages: number;
}) {
  return (
    <Document title={`For ${name}`}>
      {Array.from({ length: pages }, (_, index) => (
        <Page key={index}>
          <Text>Dear {name}</Text>
        </Page>
      ))}
    </Document>
  );
}
