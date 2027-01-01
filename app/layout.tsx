import { DraftProvider } from "../components/editor/Draft";
import "@fontsource-variable/dm-sans/wght.css";
import "@fontsource-variable/cormorant-garamond/wght.css";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "./globals.css";

export const metadata = { title: "Wishora | Digital Wedding Invitations" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <DraftProvider>{children}</DraftProvider>
      </body>
    </html>
  );
}
