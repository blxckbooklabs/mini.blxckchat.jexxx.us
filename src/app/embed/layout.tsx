/** Apply transparent embed styles before first paint (avoids dark flash over parent sites). */
export default function EmbedLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: 'document.documentElement.classList.add("mini-embed");',
        }}
      />
      {children}
    </>
  );
}