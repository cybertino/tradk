export default function Hello({ name, at }: { name: string; at: Date }) {
  return (
    <html>
      <head />
      <body>
        Hello {name}, {at.getUTCFullYear()}
      </body>
    </html>
  );
}
